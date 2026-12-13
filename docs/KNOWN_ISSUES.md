# Rủi ro và việc chưa xác minh

| Loại | Tác động | Bằng chứng / xử lý |
|---|---|---|
| Data · alpha | Một số sense Việt sai, thiếu nghĩa hoặc hình thái. S1/S2 mới kiểm mẫu đầu. | [Audit](../reports/data-audit/README.md). Đã đối chiếu đủ cho alpha tự biên soạn. Cả 10 mục chờ duyệt trước khi chấm bài. [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md). |
| Quyền dữ liệu | Mirror có nhãn license, dữ liệu phối trộn và corpus gốc có thể khác điều kiện. | Cô lập S4–S6, giữ chứng cứ quyền upstream. S8 chỉ tham chiếu. |
| Cấu hình · giáo trình | Chưa biết edition/ISBN và chương thực học. | Sáu ISBN ứng viên đã đối chiếu [Klett](CURRICULUM.md). |
| Quyền tài khoản | Chưa có project/console được chỉ định để kiểm plan, quota Gemini, UID hay consent. | Tách khỏi data gate, giữ AI runtime tắt. Chỉ cần evidence đã che định danh, không gửi key. |
| Dịch vụ ngoài | Render có cold start, Free Tier và dump công khai thay đổi. | Học offline, lưu snapshot/hash, kiểm thực tế trước rollout. |
| Môi trường | Firebase CLI kiểm update không ghi được cấu hình mặc định; dịch vụ HF first-rows trả 503. | Đã chạy CLI qua config tạm và đọc được SQLite công khai của HF. Không còn chặn audit. |
