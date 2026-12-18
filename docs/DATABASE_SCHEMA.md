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

## 2. Dexie IndexedDB (Client Offline-first · Schema v2 — Phase 4)
- **`DeutschQuest_Public` (v2 — chỉ chứa dữ liệu công khai, không có dữ liệu cá nhân):**
  - `packs`: `packId, datasetVersion, licenseGroup` (lưu `activePackVersion`, `canonicalSha256`, `recordCounts`, `sources` để chuyển đổi phiên bản nguyên tử và rollback khi shard hỏng).
  - `lexemes`: `pk (packVersion::lexemeId), packVersion, lexemeId, [packVersion+lexemeId], [packVersion+searchCasefold], [packVersion+searchUmlautFold], pos, sourceId` (2.066 mục từ thật).
  - `exactIndex`, `prefixIndex`, `formIndex`, `viReverseIndex`: `id (packVersion::key), packVersion, [packVersion+key]` (phục vụ tra cứu chính xác, tiền tố, hình thái 4.666 khóa và đảo Việt–Đức 1.765 khóa).
  - `sentences`: `pk, packVersion, pairId` (470 cặp câu song ngữ Tatoeba kèm attribution).
- **`DeutschQuest_User_{uid}` (v2 — cô lập hoàn toàn theo UID):**
  - Phase 3: `settings`, `outbox`, `syncMeta`, `deviceMeta`, `conflicts`, `backupStaging`.
  - Phase 4: `customWords` (`wordId, linkedLexemeId, lemmaNfc, searchCasefold, savedToDeck, updatedAtUtc`) — lưu ghi đè nghĩa cá nhân và từ đã lưu mà **không bao giờ sửa đổi `DeutschQuest_Public`**, đồng thời xếp vào `outbox` (`entityType: "customWord"`) để đồng bộ.
