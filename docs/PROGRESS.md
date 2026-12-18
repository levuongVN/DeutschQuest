# Tiến độ · 13/12/2026

Đầu phiên: workspace chỉ có .git, nhánh master chưa có commit, 0 remote và không có code/lockfile/tài liệu dự án. Bootstrap nguyên bộ kit và AGENTS ở root. Không có tiến độ cũ để kế thừa.

1. P00-01 kiểm phiên bản tại máy và điều kiện Free Tier chính thức. Quota tài khoản vẫn unknown.
2. P00-02 đã đọc tám nguồn, đo bảy nguồn trên snapshot/mẫu và xác minh catalog Klett. Audit phát hiện lỗi Schule/Bank và độ trùng lớn SQLite–StarDict.
3. P00-03 ghi ADR, thiết kế dự kiến, chính sách giữ dữ liệu và ngân sách có giả định.
4. P00-04 seed ma trận, ghi backlog theo dependency, lệnh tái kiểm và bàn giao. [Sổ task](TASKS.md).

Kết luận lần đầu là BLOCKED do thiếu bằng chứng độ phủ. Sau khi chủ dự án chọn “Tự giới thiệu”, đã đối chiếu 10/10 mục và cập nhật Gate 0 thành PASS cho discovery. [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md). Không có sự kiện build, commit, push, deploy hoặc kích hoạt billing trong lượt. [Bằng chứng](TESTING.md).

## Cập nhật Phase 1 · 18/12/2026

Hoàn thành cả 4 task `P01-01`..`P01-04` của Phase 1 (`DeutschQuest.DataProcessor`, `.NET 10`, 0 cảnh báo/advisory NuGet):
1. `P01-01`: Tạo solution [DeutschQuest.slnx](../DeutschQuest.slnx), registry [sources.json](../content/registry/sources.json), adapters streaming (JSONL/GZ/PART, JSON, CSV, XLSX, SQLite, Tatoeba BZ2, StarDict audit-only), `SafeDownloader` (allowlist HTTPS + size cap) và lệnh `audit` khớp 100% số đếm Phase 0 trên snapshot `data/raw/`.
2. `P01-02`: Tạo offline `StagingDatabase` SQLite (parameterized SQL), chuẩn hóa NFC, giữ nguyên hoa/umlaut (`Maße` ≠ `Masse`), tách homograph, liên kết form→lexeme, cổng bản quyền chặn S4/S5/S6/S8 xuất công khai và rerun idempotent không trùng.
3. `P01-03`: Tạo `PackageExporter` xuất tách theo nhóm giấy phép (`cc-by-sa-wiktionary`: 2.036 lexemes / 2.315 senses / 6.057 forms; `cc-by-tatoeba`: 470 cặp câu có tác giả hai phía), 4 chỉ mục (`exact`, `prefix`, `form`, `vi-reverse`), GZip xác định (0 diff giữa 2 lần chạy độc lập), toàn bộ shard 31–183 KiB (`< 25 MiB`), kèm `manifest.json`, `LICENSE_NOTICES.md` và `verify-pack`.
4. `P01-04`: Tạo schema nội dung + 6 lệnh `content audit|validate|coverage|duplicates|export|report`, máy trạng thái duyệt, tự hủy duyệt khi sửa, bất biến `Published` và báo cáo trung thực `0/300` A1 reviewed cho bản nháp [alpha-tu-gioi-thieu.json](../content/drafts/alpha-tu-gioi-thieu.json).
5. Kiểm thử & nghiệm thu cuối lượt: `dotnet build` (`0 Warning(s) / 0 Error(s)`), `11/11` xUnit tests PASS, chạy lặp 2 lần độc lập `import -> validate -> export -> verify-pack` cho 0 diff với manifest đã lưu, `content validate/duplicates/coverage` PASS schema (`0/300` A1 reviewed trung thực), quét bí mật/raw/cache/giấy phép sạch. Đã được chủ dự án phê duyệt commit và push lên `origin/master`; dừng tại Gate 1 chờ review trước khi sang Phase 2.
