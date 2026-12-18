# Kiểm chứng Phase 0 · chạy tại root

| Lệnh | Trạng thái và ý nghĩa |
|---|---|
| git rev-list --all --count / git remote / git status --short --branch | 0 commit, 0 remote, master. Tệp bootstrap, báo cáo và docs ở trạng thái untracked. |
| git diff --stat / git diff --cached --stat | Rỗng vì repository chưa track tệp. |
| git check-ignore -v data/raw/vn_de_dictionary.db | PASS, quy tắc /data/raw/ áp dụng cho snapshot. |
| python3 reports/data-audit/profile.py | Đọc snapshot cục bộ, SQLite immutable, kiểm ZIP CRC/index, phân loại JSONL và join ID trực tiếp. Output chuẩn lưu tại [profile](../reports/data-audit/profile.json). |
| python3 reports/data-audit/verify.py | So sánh byte/SHA từng tệp với snapshot, đối chiếu ID/dependency/acceptance/test plan với matrix kit, kiểm đích link Markdown nội bộ của tài liệu làm việc. |
| Web open/find và tải HTTPS | Đã đối chiếu các trang nhà cung cấp, catalog Klett và trang nguồn trong [registry](../reports/data-audit/README.md) và [Free Tier](FREE_TIER_BUDGET.md). Chưa đăng nhập console. |
| Build, lint, emulator, UI screenshots, live Gemini | NOT RUN. Chưa có phần mềm ở Phase 0. Live Gemini thiếu xác minh tài khoản/quota/consent. |

## Lặp lại trên cùng snapshot

Chạy trong root với các tệp data/raw đã tải. Nếu chuyển máy, dùng đúng URL và tên tệp từ profile.json. Riêng hai tệp .part dùng HTTP Range từ byte 0 đến 1048575. Với URL động, checksum khác nghĩa là snapshot khác và cần một lần audit mới. Tệp grund.db là bản giải nén của grund.db.gz, script đối chiếu byte trước khi mở.

```sh
gzip -dc data/raw/grund.db.gz > data/raw/grund.db
python3 reports/data-audit/verify.py
python3 reports/data-audit/profile.py > /tmp/deutschquest-phase0-rerun.json
cmp reports/data-audit/profile.json /tmp/deutschquest-phase0-rerun.json
shasum -a 256 reports/data-audit/profile.json
```

Để kiểm dữ liệu minh họa Schule và Bank, mở SQLite ở URI file:data/raw/vn_de_dictionary.db?mode=ro&immutable=1, chạy truy vấn sau.

```sql
SELECT w.word, m.meaning_text
FROM meanings AS m
JOIN words AS w ON w.id = m.word_id
JOIN sources AS s ON s.id = m.source_id
WHERE s.name = 'DucViet' AND w.word IN ('Schule', 'Bank');
```

Kết quả kiểm tại máy nằm trong [biên bản xác minh](../reports/data-audit/verification.txt).

P00-02 tiếp nối: kiểm tra mục tiếng Đức, nghĩa, hình thái và oldid của từng nguồn trong [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md). Kiểm tra tại máy cho thấy 10 mục khớp tập alpha_probe của audit, 10 oldid phân biệt. Hai câu Tatoeba được xác minh bằng ID trong deu_sentences_detailed.tsv.bz2. Kết quả thủ công là bằng chứng discovery, chưa có xác nhận của người duyệt nội dung.

## Kiểm chứng Phase 1 · 18/12/2026

| Lệnh | Trạng thái | Bằng chứng |
|---|---|---|
| `dotnet restore DeutschQuest.slnx` | PASS (0 advisory) | Sinh `packages.lock.json` cho cả CLI và Test project, 0 cảnh báo NU1901–NU1904. |
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | PASS (0W / 0E) | Build sạch với `TreatWarningsAsErrors=true`, `Nullable=enable`. |
| `dotnet test tests/DeutschQuest.DataProcessor.Tests/DeutschQuest.DataProcessor.Tests.csproj --no-build --verbosity normal` | PASS (11/11) | Unit (NFC, `Maße`≠`Masse`, homograph, malformed JSONL/partial tail, CSV multiline, XLSX macro/bounds, SafeDownloader allowlist, license gate, review state machine, content QA defects) + Integration trên snapshot thật `data/raw/` khớp 100% số đếm Phase 0. |
| `dotnet tools/DeutschQuest.DataProcessor/bin/Debug/net10.0/DeutschQuest.DataProcessor.dll audit --format md/json` | PASS | Xuất [dataprocessor-audit.md](../reports/data-audit/dataprocessor-audit.md) và [dataprocessor-audit.json](../reports/data-audit/dataprocessor-audit.json). |
| Chạy lặp 2 lần độc lập `import (S1,S2,S3,S7) -> validate -> export v0.1.0-alpha` + `diff -u` manifest + `verify-pack` | PASS | 0 diff giữa run 1 và run 2 cho cả `cc-by-sa-wiktionary` và `cc-by-tatoeba`; `verify-pack` báo `valid: true, errors: []`; toàn bộ shard 31–183 KiB (`< 25 MiB`). |
| `dotnet ... content audit --input content/drafts/alpha-tu-gioi-thieu.json --format md` | PASS schema / BLOCKED Content-ready | 0 lỗi schema/link/license; báo trung thực `0/300` A1 reviewed (10 bản ghi đang ở `Draft`). |
| `git check-ignore -v data/raw/vi.jsonl.gz data/staging/test.db` | PASS | Khớp `.gitignore` (`/data/raw/`, `/data/staging/`). |
| UI prototype screenshots, Firebase emulator, live Gemini | NOT RUN / BLOCKED | Thuộc Phase 2, 3, 7A/7B (chưa tới phase hoặc thiếu xác minh account). |
