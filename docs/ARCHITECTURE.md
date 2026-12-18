# Kiến trúc hệ thống (Phase 3 · Đã triển khai Modular Monolith + Offline-first PWA)

## 1. Luồng tổng thể & Biên bảo mật
```text
React TS Strict PWA (Dexie UID-scoped + Service Worker chỉ cache public shell/packs)
   │  Firebase Auth SDK (Google Sign-in / Auth Emulator Dev-only) -> Bearer ID Token
   ▼
ASP.NET Core Web API .NET 10 LTS (/api/v1) — Modular Monolith
   ├── FirebaseAuthMiddleware: FirebaseAdminTokenVerifier + UID Allowlist (401/403)
   ├── Explicit CORS + 256 KiB Body Limit (413) + Rate Limiter (120 req/min) + FluentValidation
   ├── GlobalExceptionHandler (ProblemDetails, không rò stack trace/secret) + Serilog đã lọc nhạy cảm
   ▼
Google.Cloud.Firestore (Firestore Spark / Firestore Emulator)
   └── firestore.rules: default-deny (allow read, write: if false) cho mọi truy cập client trực tiếp
```

## 2. Phân lớp Backend (`DeutschQuest.slnx`)
- `backend/DeutschQuest.Domain`: Thực thể thuần (`UserSettings`, `CurriculumSelection`, `SyncOperation`, `OperationReceipt`, `SyncChange`, `DeviceWatermark`, `RetentionEpochState`, `BackupEnvelope`), `CanonicalHasher` (SHA-256 chuẩn hóa).
- `backend/DeutschQuest.Application`: Hợp đồng DTO + FluentValidation, ngoại lệ nghiệp vụ (`StaleEpochException` -> 410, `RevisionConflictException` -> 409, `UnauthorizedPrincipalException` -> 401, `ForbiddenPrincipalException` -> 403), và 4 dịch vụ ứng dụng (`ProfileSettingsService`, `SyncApplicationService`, `BackupRestoreService`, `RetentionPolicyService`).
- `backend/DeutschQuest.Infrastructure`: `FirebaseOptions` (Production fail-closed khi bật emulator hoặc thiếu allowlist/project), `FirebaseAdminTokenVerifier`, `FirestoreUserDataStore` (transaction nguyên tử cho push/receipt/change/tombstone/device watermark), `InMemoryUserDataStore` (chỉ dùng cho unit test).
- `backend/DeutschQuest.Api`: Minimal API `/api/v1`, `/health` (nhẹ, không ping Firestore/Gemini), `/openapi/v1.json`, `Dockerfile` multi-stage non-root.
- `tools/DeutschQuest.DataProcessor` + `tests/DeutschQuest.DataProcessor.Tests`: giữ nguyên công cụ Phase 1 trong cùng solution.

## 3. Kiến trúc Offline-first & Sync trên Frontend
- **Dexie tách namespace:** `DeutschQuest_Public` (dictionary packs công khai) tách biệt hoàn toàn với `DeutschQuest_User_<uid>` (`settings`, `outbox`, `syncMeta`, `deviceMeta`, `conflicts`, `backupStaging`).
- **Ghi nguyên tử:** `saveSettingsOfflineAtomic` ghi đồng thời local state + immutable `operationId` vào outbox trong 1 IndexedDB transaction; chỉ báo đã lưu cục bộ sau khi commit thành công.
- **Sync Engine (`syncEngine.ts`):** Khóa leader đa tab (`navigator.locks` + fallback in-memory), retry với exponential backoff + jitter dùng đúng `operationId` cũ khi mất ACK, phân trang pull hữu hạn (`limit <= 50`), xử lý 410 stale epoch bằng checkpoint snapshot mà vẫn giữ nguyên outbox, hiển thị conflict UI để người dùng chọn `keep_local` (rebase) hoặc `accept_server`.
- **Safe Logout / Account Switch:** Kiểm tra `pendingCount`/`conflicts`, cảnh báo người dùng, xóa bộ nhớ Zustand khi đăng xuất nhưng bảo toàn outbox trong `DeutschQuest_User_<oldUid>` để không mất dữ liệu và không lộ sang UID mới.
- **Service Worker (`vite-plugin-pwa`):** Chỉ precache static shell và cache-first `/packs/**`; đặt `NetworkOnly` bắt buộc cho `/api/**` và mọi host Firebase Auth/Firestore.

Chi tiết hợp đồng: [API_SPECIFICATION.md](API_SPECIFICATION.md) · [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) · [DATA_RETENTION.md](DATA_RETENTION.md) · [DECISIONS.md](DECISIONS.md).
