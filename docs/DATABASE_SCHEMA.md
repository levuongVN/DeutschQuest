# Firestore & Dexie Schema (Phase 3)

## 1. Cloud Firestore (Truy cập duy nhất qua `.NET 10 API`)
Mọi đường dẫn đều suy ra từ `AuthenticatedPrincipal.Uid` sau khi xác minh Firebase ID token và allowlist. [firestore.rules](../firestore.rules) khóa tuyệt đối truy cập client trực tiếp (`allow read, write: if false`).

| Đường dẫn Firestore | Vai trò (Phase 3) | Bất biến & Lưu ý |
|---|---|---|
| `users/{uid}/settings/main` | Hồ sơ & cài đặt cá nhân (`UserSettings`, `CurriculumSelection`) | Có `revision`, `schemaVersion`, `deleted`, `updatedAtUtc` (server UTC). `editionVerified=false` khi chưa xác minh ISBN. |
| `users/{uid}/entities/{entityType}__{entityId}` | Kho trạng thái entity tổng quát cho sync engine + tombstone | Lưu `revision`, `deleted` (tombstone), `snapshotJson`; từ chối hồi sinh entity đã xóa (`TombstoneRejected`). |
| `users/{uid}/operationReceipts/{operationId}` | Biên nhận idempotency cho từng `operationId` bất biến | Ghi trong cùng Firestore Transaction với entity & `syncChange`. Ngăn nhân đôi khi mất ACK/retry. |
| `users/{uid}/syncChanges/{changeId}` | Nhật ký thay đổi/tombstone cho pull đồng bộ có cursor | Sắp xếp ổn định theo `(updatedAt, changeId)`. Không dồn thành mảng tăng vô hạn trong 1 document. |
| `users/{uid}/devices/{deviceId}` | Watermark thiết bị (`lastAckEpoch`, `oldestPendingEventUtc`, `lastSeenAtUtc`, `retired`) | Dùng để chứng minh an toàn trước khi xem xét compaction (> 180 ngày). |
| `users/{uid}/meta/retention` | Trạng thái epoch (`currentEpoch`, `minAcceptedEpoch`, `lastCheckpointId`) | Từ chối thao tác/cursor có `epoch < minAcceptedEpoch` bằng `410 Gone`. |

**Composite Indexes ([firestore.indexes.json](../firestore.indexes.json)):**
- `syncChanges`: `(updatedAt ASC, changeId ASC)` — phục vụ cursor pull hữu hạn.
- `operationReceipts`: `(createdAt ASC, operationId ASC)` — phục vụ kiểm đếm/xem xét compaction có phân trang.

**Collections học tập dự kiến cho Phase 5–8 (chưa ghi trong Phase 3, bảo toàn theo hợp đồng retention):**
`decks`, `vocabulary`, `customWords`, `reviewCards`, `reviewHistory`, `grammarProgress`, `translationAttempts`, `mistakes`, `notes`, `bookmarks`, `dailyStats`, `monthlyStats`, `studySessions`, `achievements`, `inventory`, `aiUsage`.

## 2. Dexie IndexedDB (Client Offline-first · Schema v3 — Phase 5)
- **`DeutschQuest_Public` (v2 — chỉ chứa dữ liệu công khai, không có dữ liệu cá nhân):**
  - `packs`: `packId, datasetVersion, licenseGroup` (lưu `activePackVersion`, `canonicalSha256`, `recordCounts`, `sources` để chuyển đổi phiên bản nguyên tử và rollback khi shard hỏng).
  - `lexemes`: `pk (packVersion::lexemeId), packVersion, lexemeId, [packVersion+lexemeId], [packVersion+searchCasefold], [packVersion+searchUmlautFold], pos, sourceId` (2.066 mục từ thật).
  - `exactIndex`, `prefixIndex`, `formIndex`, `viReverseIndex`: `id (packVersion::key), packVersion, [packVersion+key]` (phục vụ tra cứu chính xác, tiền tố, hình thái 4.666 khóa và đảo Việt–Đức 1.765 khóa).
  - `sentences`: `pk, packVersion, pairId` (470 cặp câu song ngữ Tatoeba kèm attribution).
- **`DeutschQuest_User_{uid}` (v3 — cô lập hoàn toàn theo UID):**
  - Phase 3: `settings`, `outbox`, `syncMeta`, `deviceMeta`, `conflicts`, `backupStaging`.
  - Phase 4: `customWords` (`wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc`) — lưu ghi đè nghĩa cá nhân và từ đã lưu mà **không bao giờ sửa đổi `DeutschQuest_Public`**, đồng thời xếp vào `outbox` (`entityType: "customWord"`) để đồng bộ.
  - Phase 5:
    - `decks`: `deckId, updatedAtUtc` (bộ thẻ cá nhân; bộ khởi đầu `deck-personal-a1-starter` gắn nhãn `Personal` tách biệt nội dung Reviewed).
    - `vocabItems`: `wordId, deckId, lemmaNfc, pos, level, favorite, updatedAtUtc` (từ vựng cá nhân kèm `article`, `plural`, `auxiliary`, `partizipII`, `synonyms`, `acceptedVariants`, đồng bộ tự động từ `customWords`).
    - `reviewCards`: `cardId (wordId::skill), wordId, skill, dueAtUtc, state, updatedAtUtc` (trạng thái FSRS-5 tách riêng theo 7 kỹ năng).
    - `learningEvents`: `eventId, wordId, skill, occurredAtUtc, synced` (nhật ký sự kiện học idempotent, ghi atomic cùng `reviewCards` & `outbox`).
    - `studySessions`: `sessionId, completedAtUtc` (lưu bền vững tổng kết phiên học cho `/result` và `/dashboard` qua reload).
  - Phase 6 (`DeutschQuest_User_{uid}` v4):
    - `grammarLessons`: `lessonId, level, topicTag, caseTag, status, updatedAtUtc` (bài ngữ pháp cá nhân theo luồng `Draft → Reviewed → Published / Rejected`).
    - `grammarPublishedSnapshots`: `snapshotKey (lessonId::vN), lessonId, publishedVersion, publishedAtUtc` (bản chụp bất biến kèm SHA-256 hash; sửa Draft mới không thay đổi snapshot cũ).
    - `grammarProgress`: `lessonId, bookmarked, updatedAtUtc` (tiến độ làm bài tập & đánh dấu bài gắn với `publishedVersion`).
    - `notebookEntries`: `noteId, dateIso, kapitelId, updatedAtUtc` (sổ tay cá nhân Markdown an toàn, ví dụ giáo viên, thẻ, liên kết từ/ngữ pháp & chuyển thành Flashcard).
    - `curriculumState`: `id ('main')` (giáo trình/edition/volume/Kapitel đang học & danh sách Kapitel đã hoàn thành; đổi giáo trình giữ nguyên lịch sử học).
  - Phase 7A (`DeutschQuest_User_{uid}` v5):
    - `translationAttempts`: `attemptId, itemId, direction, occurredAtUtc` (lịch sử luyện dịch 2 chiều VI→DE & DE→VI).
    - `personalVariants`: `variantId, itemId, direction` (phương án dịch cá nhân hợp lệ của người học).
    - `mistakes`: `mistakeId, itemId, direction, level, resolved, updatedAtUtc` (Sổ lỗi sai 10 nhóm lỗi, liên kết ngữ pháp & tự động đánh dấu khắc phục khi làm lại đúng).
  - Phase 8 (`DeutschQuest_User_{uid}` v6):
    - `gamificationProfile`: `id ('main')` (XP, cấp độ, Münzen ảo, streak theo lịch ngày tường minh, Streak Freeze, trang phục cáo Fritz, danh sách `awardedEventIds` chống cộng trùng).
    - `customSessionState`: `id ('active')` (trạng thái phiên học tự chọn: thời lượng, số câu, tùy chọn không bắt buộc nghe, tạm dừng/tiếp tục bền vững qua reload & offline).
