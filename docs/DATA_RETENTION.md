# Chính sách lưu giữ dự kiến

Giữ từ cá nhân, ghi chú, tiến độ, thẻ FSRS, lịch sử và attempts. Sau 12 tháng có thể đề xuất export lịch sử, chỉ xóa khi chủ dự án xác nhận và backup có checksum, counts, schemaVersion và restore preview hợp lệ. Daily stats 12 tháng rồi tổng hợp có đối chiếu, giữ monthly stats. AI cache 30 ngày, usage chi tiết 90 ngày và logs kỹ thuật 14 ngày là ngưỡng đề xuất. Bảo vệ quota window đang hoạt động.

Receipt/change/tombstone sau 180 ngày chỉ là ứng viên compact. Cần watermark thiết bị, checkpoint có version và dữ liệu reconcile, bảo toàn dedupe lịch sử, tăng minEpoch nguyên tử. Client cũ nhận conflict/expired, tải snapshot có phân trang, giữ pending outbox và rebase có xem trước. Không dùng timeout để suy ra thiết bị đã sync. Thiết bị mất với outbox chưa gửi có nguy cơ mất dữ liệu.

Cleanup bằng request hợp lệ, trang nhỏ, lease/cursor và ngân sách cho từng lượt. Dry-run trước thao tác ảnh hưởng lịch sử. Không TTL hoặc cron trả phí. [Dự toán](FREE_TIER_BUDGET.md) · [hợp đồng chi tiết](prompt-kit/15_DATA_RETENTION_PROMPT.md).
