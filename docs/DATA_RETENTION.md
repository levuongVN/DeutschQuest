# Chính sách Lưu trữ, Checkpoint, Backup & Restore (Phase 3 · Tuân thủ `15_DATA_RETENTION_PROMPT.md`)

## 1. Bất biến bảo toàn dữ liệu học tập
- **Không tự động xóa** từ cá nhân, ghi chú, decks, tiến độ, FSRS state, lịch sử ôn tập, bài dịch, study sessions, lỗi sai, curriculum hay thành tích theo tuổi dữ liệu.
- **Không dùng** Firebase TTL, cron trả phí hay managed backup trả phí. Mọi thao tác compaction hoặc khôi phục phải rõ ràng, hữu hạn và có xác nhận.

## 2. Quy tắc `operationReceipts`, `syncChanges` & `tombstones` (Ngưỡng ứng viên 180 ngày)
Triển khai thực tế tại `RetentionPolicyService` ([ApplicationServices.cs](../backend/DeutschQuest.Application/Services/ApplicationServices.cs)) và `SyncApplicationService`:
- `180 ngày` chỉ là **ngưỡng ứng viên xem xét** (`CompactionCandidateThresholdDays = 180`), tuyệt đối không tự động prune.
- Hệ thống theo dõi watermark từng thiết bị (`users/{uid}/devices/{deviceId}`: `lastAckEpoch`, `oldestPendingEventUtc`, `lastSeenAtUtc`, `retired`).
- `GET /api/v1/retention/status` chặn compaction (`safeCompactionEligible = false`) nếu:
  1. Chưa có thiết bị nào được ghi nhận, HOẶC
  2. Còn thiết bị đang hoạt động chưa ACK `currentEpoch`, HOẶC
  3. Còn thiết bị báo còn `oldestPendingEventUtc` chưa đồng bộ, HOẶC
  4. Có thiết bị offline `> 180 ngày` (không bao giờ suy diễn thiết bị offline lâu đã sync; yêu cầu backup & retire tường minh trước khi nâng `minAcceptedEpoch`).

## 3. Stale Epoch (`410 Gone`) & Checkpoint Rebase
- Khi `request.Epoch < minAcceptedEpoch` hoặc bất kỳ thao tác nào trong batch có `op.Epoch < minAcceptedEpoch`, server trả **`410 Gone`** (`StaleEpochException`) và **không bao giờ** replay thao tác cũ như thao tác mới, cũng **không hồi sinh** entity đã có tombstone (`TombstoneRejected`).
- Trên frontend (`syncEngine.ts`), khi nhận `410`:
  1. Giữ nguyên outbox chưa ACK cục bộ (không xóa âm thầm).
  2. Gọi `GET /api/v1/sync/checkpoint?page=1&pageSize=25` lấy snapshot phân trang và cập nhật `epoch`/`minAcceptedEpoch`.
  3. Mở `ConflictRecord` (`STALE_EPOCH_REBASE_REQUIRED`) để người dùng tự đối chiếu và chọn `keep_local` (rebase sang `serverRevision` + `currentEpoch` mới) hoặc `accept_server`.

## 4. Backup & Restore do người dùng kiểm soát
- **Backup (`GET /api/v1/backup/export`):** Xuất JSON có phiên bản (`schemaVersion: "1.0.0"`), `uid`, `contentVersions`, `recordCounts`, `payload` và `sha256Digest` tính theo canonical JSON (`CanonicalHasher.ComputeBackupDigest`). Trình duyệt tải trực tiếp về máy; **không lưu trữ backup lâu dài trên Render ephemeral filesystem**.
- **Restore Dry-run (`POST /api/v1/backup/preview`):** Kiểm định dạng, schema version, SHA-256 checksum, khớp `backup.uid == principal.uid` và sinh bảng diff/xung đột với **0 ghi vào Firestore**.
- **Confirmed Restore (`POST /api/v1/backup/restore`):** Bắt buộc `confirmed: true` (UI yêu cầu đánh dấu xác nhận tường minh sau khi xem preview), từ chối cross-UID và từ chối checksum sai.

Dự toán dung lượng 1/3/5 năm kèm số đo thực tế Phase 3: [FREE_TIER_BUDGET.md](FREE_TIER_BUDGET.md).
