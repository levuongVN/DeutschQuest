# Hợp đồng API (`/api/v1`) — Phase 3

OpenAPI JSON tự động xuất tại `GET /openapi/v1.json`. Mọi thời gian đều là UTC ISO-8601 từ server. Giới hạn kích thước payload toàn cục: `256 KiB` (`413 Payload Too Large`); rate limit: `120 req/phút/IP` (`429`); batch push tối đa `50` thao tác/lượt; pagination pull/checkpoint hữu hạn (`1..100`).

Tất cả endpoint `/api/v1/**` yêu cầu `Authorization: Bearer <Firebase ID Token>` hợp lệ và UID thuộc `Firebase:AllowedUids` (`401` khi thiếu/sai token, `403` khi ngoài allowlist). Không bao giờ đọc UID từ body/query để xác định danh tính. Lỗi trả về chuẩn `ProblemDetails` kèm `traceId`, không lộ stack trace/secret.

| Method & Route | Auth | Đầu vào chính | Phản hồi & Bất biến |
|---|---|---|---|
| `GET /health` | Public | — | `200 OK` (`status`, `service`, `serverTimeUtc`). Không ping Firestore/Gemini. |
| `GET /openapi/v1.json` | Public | — | OpenAPI 3.x contract JSON. |
| `GET /api/v1/me` | Bearer + Allowlist | — | `UserProfileResponse`: `uid`, `email`, `displayName`, `settings`, `currentEpoch`, `minAcceptedEpoch`, `serverTimeUtc`. |
| `GET /api/v1/profile/settings` | Bearer + Allowlist | — | `UserSettings` của principal. |
| `PUT /api/v1/profile/settings` | Bearer + Allowlist | `UpdateSettingsRequest` (FluentValidation) | Cập nhật atomic kèm `baseRevision`/`operationId`, tạo `syncChange` & `operationReceipt`; `409` nếu xung đột revision. |
| `POST /api/v1/sync/push` | Bearer + Allowlist | `deviceId`, `epoch`, `oldestPendingEventUtc`, `operations[]` (1..50) | Transaction kiểm epoch/receipt/revision/tombstone -> trả từng kết quả (`Applied`, `DuplicateReplay`, `Conflict`, `TombstoneRejected`); `410` nếu `epoch < minAcceptedEpoch` hoặc có thao tác thuộc epoch đã hết hạn. |
| `GET /api/v1/sync/pull` | Bearer + Allowlist | `cursor`, `limit` (1..100), `epoch`, `deviceId` | Trả `changes[]` (gồm tombstones), `nextCursor`, `hasMore`, sắp ổn định theo `(updatedAt, changeId)`; `410` nếu stale epoch. |
| `GET /api/v1/sync/checkpoint` | Bearer + Allowlist | `page` (>=1), `pageSize` (1..100) | Snapshot phân trang hiện hành + `latestCursor` + `currentEpoch`/`minAcceptedEpoch` để thiết bị offline >180 ngày rebase an toàn. |
| `GET /api/v1/backup/export` | Bearer + Allowlist | — | `BackupEnvelope` JSON (`schemaVersion: 1.0.0`, `uid`, `contentVersions`, `recordCounts`, `payload`, `sha256Digest`). Tải thẳng về máy người dùng, không lưu lâu dài trên Render disk. |
| `POST /api/v1/backup/preview` | Bearer + Allowlist | `backup`, `mode` (`merge`\|`replace`) | Dry-run **không ghi DB**: kiểm schema, `sha256Digest`, `uid == principal.Uid` và trả bảng `diffs[]` + `errors[]`. |
| `POST /api/v1/backup/restore` | Bearer + Allowlist | `backup`, `mode`, `confirmed: true` | Từ chối `400` nếu `confirmed != true`, sai checksum hoặc khác UID; áp dụng khôi phục an toàn và trả revision/epoch mới. |
| `GET /api/v1/retention/status` | Bearer + Allowlist | — | Trả `currentEpoch`, `minAcceptedEpoch`, `compactionCandidateDays: 180`, `safeCompactionEligible`, `compactionBlockReason`, `receiptCount`, `changeCount`, `devices[]`. |
| `POST /api/v1/learning/events` | Bearer + Allowlist | `RecordLearningEventRequest` (`eventId`, `wordId`, `skill`, `mode`, `rating`, `outcome`, `hintsUsed`, `occurredAtUtc`, `contentVersion`, `generationVersion`, `reliability`) | Ghi nhận sự kiện học idempotent theo `eventId` (trả `DuplicateReplay` khi gửi lại, không đếm trùng), recompute canonical FSRS-5 theo `(occurredAtUtc, eventId)` tách riêng từng kỹ năng (`cardId = wordId::skill`). |
| `GET /api/v1/learning/cards` | Bearer + Allowlist | `dueOnly` (optional bool) | Trả danh sách `FsrsCardState` (7 kỹ năng tách biệt) của principal kèm `dueAtUtc`, `stability`, `difficulty`, `reps`, `lapses`, `algorithmVersion: fsrs-5-ref-v1`. |
| `POST /api/v1/learning/exercises/generate` | Bearer + Allowlist | `GenerateExercisesRequest` (`items[]`, `mode`, `seed`, `maxCount`) | Sinh bài tập xác định `exgen-v1.0.0` (0 AI): từ chối mục `Imported`/`Draft`, bỏ dạng bài khi thiếu trường hình thái, loại bỏ đồng nghĩa/biến thể khỏi distractor MCQ. |
| `GET /api/v1/content/grammar` | Bearer + Allowlist | — | Trả `lessons[]` và `publishedSnapshots[]` (bất biến theo `lessonId::vN`) của principal. |
| `POST /api/v1/content/grammar` | Bearer + Allowlist | `UpsertGrammarLessonRequest` | Kiểm tra XSS/schema/giấy phép; nếu sửa bài `Reviewed`/`Published` sẽ tự tạo bản `Draft` revision mới mà không sửa snapshot đã xuất bản. |
| `POST /api/v1/content/grammar/{lessonId}/transition` | Bearer + Allowlist | `TransitionGrammarStatusRequest` (`Reviewed`\|`Published`\|`Rejected`\|`Draft`) | Thực thi máy trạng thái duyệt; khi chuyển `Published` sẽ tạo `GrammarPublishedSnapshot` bất biến kèm SHA-256 hash. |
| `GET /api/v1/content/curriculum` | Bearer + Allowlist | — | Trả danh mục Klett *Netzwerk neu* ISBN xác minh + lộ trình B2 độc lập cùng `activeState` của principal. |
| `PUT /api/v1/content/curriculum/active` | Bearer + Allowlist | `UpdateActiveCurriculumRequest` (`editionId`, `volumeId`, `activeKapitelId`, `learnedKapitelIds`) | Chuyển giáo trình / Kapitel đang học, **bảo toàn 100%** lịch sử FSRS & sự kiện học. |
| `GET /api/v1/ai/quota` | Bearer + Allowlist | — | Trả trạng thái nội bộ `AiQuotaStatusDto` (`enabled`, `configured`, `model`, `userUsedToday`/`userLimitDaily`, `projectUsedToday`/`projectLimitDaily`, `resetAtUtc`, `circuitBreakerOpen`). |
| `POST /api/v1/translation/evaluate` | Bearer + Allowlist | `TranslationEvaluateApiRequest` (`direction`, `sourcePrompt`, `userAnswer`, `acceptedAnswers`, `personalVariants`, `requestAiAdvisory`, `consentGranted`) | Chấm xác định 2 chiều trước (không gọi AI khi `Correct`); nếu `NeedsReview`/`Incorrect` + `consentGranted=true` sẽ đặt quota nguyên tử và gọi `GeminiProvider` tư vấn (fallback an toàn khi thiếu key/429/403/timeout/JSON lỗi). |
| `GET /api/v1/mistakes` | Bearer + Allowlist | — | Trả danh sách `MistakeRecord` (10 nhóm lỗi chuẩn) của principal. |
| `POST /api/v1/mistakes` | Bearer + Allowlist | `UpsertMistakeRequest` | Lưu/cập nhật lỗi sai và trạng thái khắc phục vào kho sync theo UID. |
| `POST /api/v1/ai/assistant` | Bearer + Allowlist | `AssistantApiRequest` (`intent` 1/10, `userQuery`, `context` tối thiểu, `validGrammarIds`, `consentGranted`) | Tái sử dụng `GeminiProvider` + `AiQuotaService` + cache UID; redact PII, lọc `grammarRefs`, đánh dấu mọi bản nháp `isDraftOnly=true`, fallback offline an toàn khi thiếu key. |
| `POST /api/v1/ai/analyze-sentence` | Bearer + Allowlist | `SentenceAnalyzeApiRequest` (`sentence`, `validGrammarIds`, `requestAi`, `consentGranted`) | Phân tích cụm từ & vai trò/cách (Kasus); `SentenceSpanValidator` kiểm offset UTF-16 không chồng lấn & lọc `linkedGrammarId`; tự fallback `offline-curated-analyzer-v1`. |
| `GET /api/v1/analytics/overview` | Bearer + Allowlist | `wWeakness`, `wForgetting`, `wLevelFit`, `wGoal` (optional) | Trả `skillMastery` (tối thiểu 3 mẫu, không thành thạo sớm), `weaknesses` tách theo `(wordId, skill)`, `appliedWeights` chuẩn hóa (mặc định 35/30/20/15) và `dailyPlan` (0 AI). |
| `GET /api/v1/gamification/profile` | Bearer + Allowlist | — | Trả `profile` (XP, Level, Münzen, Streak, Streak Freeze, trang phục Fritz) và `shopCatalog` (100% ảo, 0 tiền thật). |
| `POST /api/v1/gamification/shop/buy` | Bearer + Allowlist | `BuyShopItemRequest` (`itemId`) | Mua vật phẩm Münzen nguyên tử; từ chối `400` nếu thiếu số dư (không bao giờ âm) hoặc đã sở hữu trang phục. |
| `POST /api/v1/gamification/outfit/equip` | Bearer + Allowlist | `EquipOutfitRequest` (`outfitId`) | Trang bị vật phẩm đã sở hữu cho cáo Fritz. |
