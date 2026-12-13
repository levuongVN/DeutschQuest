# Hợp đồng API dự kiến

REST /api/v1, DTO có kiểu, OpenAPI, UTC ISO-8601, kích thước request và batch giới hạn. Tất cả thao tác cá nhân dùng Bearer ID token đã kiểm issuer, audience, expiry và allowlist. 401 khi thiếu/sai token, 403 khi không được phép, 409 khi conflict, 410 khi cursor hết hạn, 429 khi giới hạn. Lỗi theo Problem Details với request ID an toàn.

| Route đề xuất | Đầu vào | Kết quả và bất biến |
|---|---|---|
| GET /me | token | profile/settings của principal |
| POST /sync/push | deviceId, epoch, operations có id/baseRevision/entity/type/payload | receipt cũ khi replay, trạng thái từng operation, atomic theo operation |
| GET /sync/pull | cursor, limit, epoch | changes/tombstones, nextCursor và hasMore, thứ tự ổn định |
| POST /backup/preview | schemaVersion, digest, counts | danh sách xung đột, chưa ghi dữ liệu |
| POST /ai/grade | item/version, hướng dịch, câu, consent | kết quả đã validate hoặc NeedsReview, quota backend |

Test sau này: mất ACK → retry không nhân đôi; đổi UID → không đọc chéo; stale epoch → giữ outbox rồi reconcile; free quota chưa rõ → không gửi provider. Liveness chỉ kiểm tiến trình, readiness không kích hoạt truy vấn DB/AI định kỳ.
