# Ngân sách 0 VNĐ/tháng · đối chiếu 13/12/2026

| Dịch vụ | Hạn mức công bố | Tài khoản DeutschQuest và xử lý |
|---|---|---|
| Cloudflare Pages Free | 500 build/tháng, 1 đồng thời, 20 phút/build, 20.000 tệp/site, tối đa 25 MiB/asset. | Chưa xác minh account. Shard mục tiêu 1–5 MiB nén, kiểm file thực <25 MiB. [Cloudflare](https://developers.cloudflare.com/pages/platform/limits/) |
| Render Free Docker | 750 instance-hour/workspace/tháng, chia sẻ giữa dịch vụ. Ngủ sau 15 phút vắng traffic, khởi động lại khoảng 1 phút theo nhà cung cấp. Filesystem tạm. | Chưa đo cold start thực tế. Bandwidth/build minutes dùng chung workspace, quota khả dụng chưa biết. Hiển thị retry có backoff, tiếp tục offline. Render khuyến cáo Free cho hobby/test. [Render](https://render.com/docs/free) |
| Firebase Spark, Google Sign-in, Firestore Standard | Một DB miễn phí/project, 1 GiB, 50.000 reads, 20.000 writes và 20.000 deletes/ngày, 10 GiB outbound/tháng. Spark không cần phương thức thanh toán. | Chưa xác minh plan/usage/project hay identity provider. Dữ liệu cá nhân qua API, không TTL/PITR/backup quản lý. [Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) · [Firestore](https://firebase.google.com/docs/firestore/quotas) |
| Gemini Developer API | Việt Nam có trong danh sách. gemini-3.1-flash-lite là ứng viên text có giá input/output Free Tier. Dữ liệu Free Tier có thể dùng cải thiện sản phẩm. | Chưa xác minh account, vùng chạy backend, model cho project, RPM/TPM/RPD hay consent. Quota nội bộ cho phép gọi hiện là 0. Không gọi thử. Chỉ mở bằng cấu hình với hạn mức thực từ AI Studio. [Giá](https://ai.google.dev/gemini-api/docs/pricing) · [Vùng](https://ai.google.dev/gemini-api/docs/available-regions) · [Quota](https://ai.google.dev/gemini-api/docs/rate-limits) |

## Mô hình sử dụng đề xuất

Ước tính cho một người/ngày. Mỗi read/write dưới đây tính theo document, chưa đo telemetry. Ví dụ transaction ôn đọc receipt, thẻ, epoch và ghi lịch sử, thẻ, change, receipt. Số đọc thêm khi retry và index-entry reads phụ thuộc truy vấn/index thật.

| Nghiệp vụ | Tần suất giả định | Reads / writes / deletes mỗi lần | Truyền dữ liệu dự kiến |
|---|---:|---|---|
| Tra từ offline | 100 | 0 / 0 / 0 | Tải pack một lần từ Pages |
| Ôn và sync push | 50 | 3 / 4 / 0 | 2 KiB trả về/lần |
| Pull một trang | 5 | tối đa 20 / 0 / 0 | 20 KiB/trang |
| Đọc profile, dashboard | 3 | 6 / 0 / 0 | 6 KiB/lần |
| AI khi đủ điều kiện | 5 | 3 / 3 / 0 cho quota/cache/usage | 2 KiB/lần từ DB, token tính riêng |
| Dọn 100 cache đã hết hạn | theo yêu cầu | 100 / 1 checkpoint / 100 | trang tối đa 100, dự trù thêm index |

Kịch bản đủ 5 lượt AI và 1 lần dọn: khoảng 383 reads, 216 writes, 100 deletes/ngày trước retry/index. Bốn dòng nghiệp vụ có egress ước tính cộng 228 KiB/ngày. Trần nội bộ đề xuất cảnh báo 60/80/90% theo cả workspace/project, dừng việc phụ trước khi cạn quota, giữ outbox. Đối chiếu console thực trước sử dụng. Không liên kết billing hoặc trial để vượt hạn mức.

Giả sử 150 mutation/ngày, mỗi mutation có 2 KiB history + 2 KiB metadata, hệ số index/overhead 1,5. Giữ toàn bộ cho kết quả xấp xỉ 321/962/1.604 MiB sau 1/3/5 năm. Nếu đủ điều kiện compact riêng metadata sau 180 ngày: khoảng 240/560/881 MiB. Chưa gồm dữ liệu cố định, cache, bản sao và egress thực. Thiết kế xử lý tại [retention](DATA_RETENTION.md).
