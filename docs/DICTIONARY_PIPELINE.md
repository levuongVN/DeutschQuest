# Pipeline từ điển · DeutschQuest.DataProcessor (Phase 1.1)

## Kiến trúc và 9 lệnh CLI

CLI `.NET 10` tại [tools/DeutschQuest.DataProcessor/](../tools/DeutschQuest.DataProcessor/DeutschQuest.DataProcessor.csproj), quản lý nguồn tại [content/registry/sources.json](../content/registry/sources.json).

Đầy đủ 9 lệnh pipeline + 6 lệnh con `content`:
- `audit`: kiểm toán S1–S7 (chỉ xuất thống kê tổng hợp, `[JsonIgnore]` các danh sách raw).
- `download`: tải an toàn với HTTPS, kiểm từng hop redirect theo allowlist, timeout tổng thể, giới hạn dung lượng, kiểm SHA-256 trước khi `File.Move` nguyên tử (không ghi đè snapshot hợp lệ khi lỗi/ngắt).
- `import`: kiểm trước `expectedSha256` & `expectedBytes` của tệp chính và toàn bộ `components[]` (đủ 3 tệp `.bz2` của Tatoeba S7); chặn S4/S5/S6/S8 xuất công khai; ghi theo bounded batch (`--batch-size 250`) trong SQLite transaction để không tích lũy cả corpus trong RAM.
- `normalize`: xác minh toàn bộ bảng `lexemes` trong staging thỏa mãn Unicode NFC, `search_casefold` và `search_umlaut_fold`.
- `merge`: phân tích xuyên nguồn không phá hủy (giữ nguyên toàn bộ `lexemes`/`senses`/`forms` theo `sourceId`), ghi nhận xung đột xác định vào bảng `conflicts` (bất biến theo thứ tự import).
- `validate`: kiểm `PRAGMA integrity_check`, `PRAGMA foreign_key_check` và kiểm cổng giấy phép trong staging.
- `export`: xuất tách theo nhóm giấy phép (`cc-by-sa-wiktionary`, `cc-by-tatoeba`), GZip header xác định (MTIME=0, OS=0x03), trần cứng `< 25 MiB`/shard, 4 chỉ mục (`exact`, `prefix`, `form` chứa đủ `lexemeId/formNfc/features/sourceId/rank`, `vi-reverse`), `manifest.json` (kèm `previousVersionMigrationMap`) và `LICENSE_NOTICES.md`.
- `verify-pack`: kiểm tồn tại tệp, `< 25 MiB`, `compressedBytes`, SHA-256, giải nén GZip, `uncompressedBytes`, JSON hợp lệ, exact `recordCount`, `canonicalContentSha256` và `LICENSE_NOTICES.md`.
- `report`: báo cáo thống kê staging, `rejects` và `conflicts`.
- `content audit|validate|coverage|duplicates|export|report`: QA nội dung và máy trạng thái duyệt cho Phase 8.5.

## Định danh ổn định & chống gộp ngầm xuyên nguồn
- `LexemeId` = `lex_<sha256(language|sourceId|lemmaNfc|pos|homographIndex|licenseGroup)[0..16]>`.
- Bảo toàn chữ hoa & umlaut tiếng Đức (`Maße` ≠ `Masse`), không gộp ngầm mục từ cùng `(lemma, pos, homographIndex)` giữa S1/S2/S3, bảo toàn toàn bộ nghĩa, hình thái, provenance và ghi xung đột vào `conflicts`.

## Runbook tái tạo gói `v0.1.0-alpha` từ snapshot cục bộ (`data/raw/`)

```sh
dotnet restore DeutschQuest.slnx
dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false

DLL=tools/DeutschQuest.DataProcessor/bin/Debug/net10.0/DeutschQuest.DataProcessor.dll
DB=data/staging/repro.db
rm -f "$DB"

dotnet "$DLL" import --source S1 --input data/raw/en-de.jsonl.part --staging "$DB"
dotnet "$DLL" import --source S2 --input data/raw/de.jsonl.part --staging "$DB"
dotnet "$DLL" import --source S3 --input data/raw/vi.jsonl.gz --staging "$DB"
dotnet "$DLL" import --source S7 --input data/raw/vie-deu_links.tsv.bz2 --staging "$DB"
dotnet "$DLL" normalize --staging "$DB"
dotnet "$DLL" merge --staging "$DB"
dotnet "$DLL" validate --staging "$DB"
dotnet "$DLL" export --dataset-version v0.1.0-alpha --staging "$DB" --output-dir content/packages
dotnet "$DLL" verify-pack --pack-dir content/packages/v0.1.0-alpha/cc-by-sa-wiktionary
dotnet "$DLL" verify-pack --pack-dir content/packages/v0.1.0-alpha/cc-by-tatoeba
```

## Kết quả đo thực tế `v0.1.0-alpha` (Phase 1.1 · 18/12/2026)

- **Hiệu năng & bộ nhớ (bounded batch = 250):**
  - `S1` (1 MiB, 205 dòng): `122 ms`, `7,0 MiB` managed RAM, `1` batch.
  - `S2` (1 MiB, 95 dòng): `73 ms`, `3,8 MiB` managed RAM, `1` batch.
  - `S3` (34,4 MiB gzip, 425.353 dòng → 1.813 DE lexemes): `3.319 ms`, `10,6 MiB` managed RAM, `8` batches.
  - `S7` (3 tệp `.bz2`, 470 cặp câu có tác giả hai phía): `2.658 ms`, `13,8 MiB` managed RAM, `2` batches.
- **Xung đột xuyên nguồn (`merge`):** 28 nhóm `(lemma, pos)` xuất hiện ở ≥2 nguồn → **14 xung đột** được ghi xác định (ví dụ `Mensch` `homograph_count` S2=2 vs S3=1, `Mensch` `morphology.plurals` S2 vs S3, và 12 khác biệt IPA giữa S1/S2/S3).
- **Gói `cc-by-sa-wiktionary` (6 shards, 536.845 B nén):** 2.066 lexemes, 2.316 senses, 6.081 forms, `canonicalContentSha256 = b2cbd2b6f125cbb720a8254cc06c5ba5f4cad2b04b23b3ebbce2ca01279e025a`. [manifest.json](../content/packages/v0.1.0-alpha/cc-by-sa-wiktionary/manifest.json) · [LICENSE_NOTICES.md](../content/packages/v0.1.0-alpha/cc-by-sa-wiktionary/LICENSE_NOTICES.md).
- **Gói `cc-by-tatoeba` (1 shard, 41.017 B nén):** 470 cặp câu VI–DE, `canonicalContentSha256 = bfd21ad6fbab4c1318ad2a9bf5e8661c04389fb12c556e32dfc8bbedd00e8828`. [manifest.json](../content/packages/v0.1.0-alpha/cc-by-tatoeba/manifest.json) · [LICENSE_NOTICES.md](../content/packages/v0.1.0-alpha/cc-by-tatoeba/LICENSE_NOTICES.md).
- **Kiểm chứng 5 cặp tra cứu form trên gói alpha:** `gegangen→gehen`, `geholfen→helfen`, `Bücher→Buch`, `Kindern→Kind`, `besser→gut` đạt **0/5** trong `v0.1.0-alpha` do S1/S2 mới là mẫu 1 MiB đầu tệp và S3 `viwiktionary` không chứa 5 mục từ này (không tự chế dữ liệu).
- **Giới hạn alpha & kế hoạch mở rộng nguồn hợp pháp:** gói `v0.1.0-alpha` chỉ là gói kiểm chứng pipeline/alpha (2.066 lexemes), **không đánh đồng với Extended corpus đầy đủ (50–100k lemmas)**. Khi mở rộng sang bản đầy đủ, chỉ cần tải dump full S1 (`kaikki.org-dictionary-German.jsonl`) và S2 (`dewiktionary/raw-wiktextract-data.jsonl.gz`, đều CC BY-SA 4.0), chạy `audit` cập nhật checksum trong `sources.json`, rồi chạy lại đúng runbook trên mà không đổi kiến trúc hay chạm tới các nguồn quarantine (S4/S5/S6/S8).
