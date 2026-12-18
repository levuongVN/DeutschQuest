# Pipeline từ điển · DeutschQuest.DataProcessor (Phase 1)

## Kiến trúc và luồng dữ liệu

CLI `.NET 10` tại [tools/DeutschQuest.DataProcessor/](../tools/DeutschQuest.DataProcessor/DeutschQuest.DataProcessor.csproj), quản lý nguồn tại [content/registry/sources.json](../content/registry/sources.json).

Luồng xử lý:
1. **Nguồn và cổng bản quyền:** kiểm `PermissionStatus` (`ApprovedConditional` mới được xuất công khai; `InternalReference` S4/S6, `BlockedRedistribution` S5 và `ReferenceOnly` S8 bị chặn xuất công khai).
2. **Adapters streaming:** `JsonlAdapter` (`.jsonl`, `.jsonl.gz`, `.jsonl.part`, bỏ dòng cuối cắt dở, gỡ UTF-8 BOM), `JsonAdapter`, `CsvAdapter` (RFC 4180 multiline/quotes), `XlsxAdapter` (OpenXML giới hạn bytes/rows/cells, cấm DTD và `vbaProject.bin`), `SqliteAdapter` (read-only + `PRAGMA integrity_check`/`foreign_key_check`), `TatoebaAdapter` (`.tsv.bz2` kiểm tác giả hai phía), `StarDictAuditAdapter` (chỉ đọc audit).
3. **Staging SQLite offline:** [StagingDatabase.cs](../tools/DeutschQuest.DataProcessor/Storage/StagingDatabase.cs), toàn bộ truy vấn có tham số, khóa chạy lại theo `(source_id, snapshot_sha256)` giúp rerun không trùng bản ghi.
4. **Chuẩn hóa & định danh xác định:** Unicode NFC, giữ nguyên chữ hoa/umlaut tiếng Đức (`Maße` ≠ `Masse`), khóa tìm kiếm phụ `casefold`/`umlaut_fold` không dùng làm ID, tách homograph theo `homograph_index` và `pos`.
5. **Đóng gói theo nhóm giấy phép:** [PackageExporter.cs](../tools/DeutschQuest.DataProcessor/Services/PackageExporter.cs) xuất riêng `cc-by-sa-wiktionary` (S1–S3) và `cc-by-tatoeba` (S7), gzip chuẩn hóa header (MTIME=0, OS=Unix) để hai lần chạy cho cùng SHA-256, trần cứng `< 25 MiB`/shard, kèm chỉ mục `exact`, `prefix`, `form`, `vi-reverse`, `manifest.json` và `LICENSE_NOTICES.md`.
6. **QA nội dung (hooks cho Phase 8.5):** [ContentQaService.cs](../tools/DeutschQuest.DataProcessor/Services/ContentQaService.cs) hỗ trợ `content audit|validate|coverage|duplicates|export|report`, máy trạng thái duyệt `Imported -> Draft -> InReview -> Reviewed -> Published | Rejected`, tự hủy duyệt khi sửa nội dung, bất biến bản `Published` và tách hẳn fixture/AI draft/imported khỏi chỉ tiêu reviewed.

## Kết quả chạy thực tế `v0.1.0-alpha` (18/12/2026)

- **Báo cáo audit CLI:** [dataprocessor-audit.md](../reports/data-audit/dataprocessor-audit.md) · [dataprocessor-audit.json](../reports/data-audit/dataprocessor-audit.json) (khớp 100% số đếm Phase 0 `profile.json`).
- **Gói `cc-by-sa-wiktionary` (S1–S3):** 2.036 lexemes, 2.315 senses, 6.057 forms, 6 shards (31–183 KiB nén), `canonicalContentSha256 = d8beba66496b657aba3bd49f526cff24bdff0d5c867a5844c01b04c422cd4811`. [manifest.json](../content/packages/v0.1.0-alpha/cc-by-sa-wiktionary/manifest.json) · [LICENSE_NOTICES.md](../content/packages/v0.1.0-alpha/cc-by-sa-wiktionary/LICENSE_NOTICES.md).
- **Gói `cc-by-tatoeba` (S7):** 470 cặp câu VI–DE có tên tác giả hai phía (loại 1 liên kết khuyết đầu mút), 1 shard (41 KiB nén), `canonicalContentSha256 = bfd21ad6fbab4c1318ad2a9bf5e8661c04389fb12c556e32dfc8bbedd00e8828`. [manifest.json](../content/packages/v0.1.0-alpha/cc-by-tatoeba/manifest.json) · [LICENSE_NOTICES.md](../content/packages/v0.1.0-alpha/cc-by-tatoeba/LICENSE_NOTICES.md).
- **Lớp Core đã duyệt (`reviewedCoreEntries`):** `0/300` (10 mục alpha ở [alpha-tu-gioi-thieu.json](../content/drafts/alpha-tu-gioi-thieu.json) đang ở trạng thái `Draft`, chờ chủ dự án duyệt).
