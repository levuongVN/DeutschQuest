# Kiến trúc dự kiến

PWA React → Firebase Auth (Google) để lấy ID token → ASP.NET Core /api/v1 → Firestore Spark. Chỉ API xác thực token và UID allowlist mới chọn đường dẫn người dùng. Domain chứa logic thuần, Application định nghĩa use case, Infrastructure chứa Firebase/Gemini, Api quản lý validation, auth, DI và Problem Details. Rules mặc định từ chối client. Admin SDK vượt Rules nên phải test authorization trực tiếp ở API. Service worker chỉ cache shell và pack công khai.

Dexie tách dữ liệu theo UID, ghi outbox trước khi báo đã lưu. Push theo lô, transaction kiểm epoch/receipt/revision, ghi entity, change và receipt cùng lúc. Retry cùng operationId khi mất ACK. Pull theo (serverTime, changeId) có cursor, trang hữu hạn, backoff và khóa nhiều tab. Ghi chú xung đột cần người dùng xử lý, sự kiện học append-only chống trùng, tombstone chống hồi sinh. Logout/chuyển tài khoản khi còn outbox cần cảnh báo và phương án sync/export.

Các quyết định, hợp đồng và biên dữ liệu tại [ADR](DECISIONS.md), [API](API_SPECIFICATION.md), [schema](DATABASE_SCHEMA.md) và [retention](DATA_RETENTION.md).
