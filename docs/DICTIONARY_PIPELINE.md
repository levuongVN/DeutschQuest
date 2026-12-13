# Discovery từ điển

[Registry, điều kiện tái sử dụng và kiểm tra ngôn ngữ](../reports/data-audit/README.md) · [snapshot và số đo](../reports/data-audit/profile.json). Audit trên tệp cục bộ phục vụ discovery. Chưa thực hiện DataProcessor.

Nguồn → snapshot có URL/date/SHA-256 → kiểm license → staging offline → chuẩn hóa NFC → tách lemma, form, homograph và sense → QA → shard/manifest. Thiếu gloss, mạo từ, hình thái hoặc quyền phải có trạng thái tường minh. Chỉ reviewed sense/exercise đủ điều kiện chấm, giữ provenance từng sense. Extended, reviewed core và personal tách riêng.

Manifest dự kiến có schemaVersion, datasetVersion, nguồn, attribution, license, counts, compressed bytes, SHA-256 từng shard. Kiểm hai lần chạy cùng đầu vào cho cùng IDs/checksum, thử thiếu dung lượng và rollback. [Backlog Phase 1](TASKS.md).
