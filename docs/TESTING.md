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

## Kiểm chứng Phase 1.1 · Gate Hardening (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)`. |
| `dotnet test tests/DeutschQuest.DataProcessor.Tests/DeutschQuest.DataProcessor.Tests.csproj --no-build --verbosity normal` | **PASS (15/15)** | **13 Fixture tests + 2 RealSnapshot tests**, **0 Failed, 0 Skipped** (6.86s). Không còn lệnh `return` bỏ qua ngầm trên test snapshot thật. |
| 3 lần chạy độc lập (`Run 1: S1→S2→S3→S7`, `Run 2` độc lập, `Run 3` đảo thứ tự `S7→S3→S2→S1`) + `diff -u` | **PASS** | `0 diff` giữa cả 3 lần chạy cho cả `cc-by-sa-wiktionary` (`b2cbd2b6...`) và `cc-by-tatoeba` (`bfd21ad6...`). |
| `verify-pack` trên 2 gói đã commit trong `content/packages/v0.1.0-alpha/` (đủ 7 shard/index `.json.gz`) | **PASS** | Kiểm SHA-256, bytes nén, GZip integrity, bytes giải nén, JSON, exact `RecordCount`, `CanonicalContentSha256` và `LICENSE_NOTICES.md`: `valid: true, errors: []`. |
| Kiểm tra 5 cặp tra cứu form trên `v0.1.0-alpha` | **GAP ĐÃ GHI NHẬN (0/5)** | 0/5 trên alpha do S1/S2 mới là mẫu 1 MiB đầu tệp; cơ chế form-index đã kiểm chứng trên 6.081 forms thật, không chế dữ liệu. |
| Quét bí mật, raw data, cache và quarantine S4/S5/S6/S8 | **PASS** | 0 bí mật; 0 raw/staging/bin/obj trong git; S4/S5/S6/S8 bị chặn xuất công khai. |

## Kiểm chứng Phase 2 · UI/UX Prototype (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `cd frontend && npm run lint` | **PASS** | ESLint `0 errors, 0 warnings`. |
| `cd frontend && npm run typecheck` | **PASS** | `tsc --noEmit` strict mode `0 errors`. |
| `cd frontend && npm run build` | **PASS** | Vite production bundle: `dist/assets/index-*.js` (`358.23 kB` / `106.97 kB gzip`), CSS `7.85 kB gzip`, WOFF2 `Be Vietnam Pro` self-hosted. |
| `cd frontend && CI=true npm test` | **PASS (6/6)** | Vitest + React Testing Library (`PrototypeApp.test.tsx`): Fritz 5 poses, Light/Dark + Focus Mode, Flashcard flip/rate, Umlaut caret insertion + drawer preserves draft, Dictionary search/save, Ctrl+K + Empty/Error/Offline states. |
| `cd frontend && npm run test:e2e` | **PASS (30/30)** | Playwright Chromium (`159.0.8154.6`) chụp 28 ảnh thật (`1280×800` & `390×844` × Light/Dark), 0 lỗi tràn ngang tại `360/390/768/1280/1440px`, kiểm `Tab` skip-link, `Ctrl+K`, `Escape`, `prefers-reduced-motion: reduce` và 0 lỗi console/pageerror. [SCREENSHOT_INDEX.md](../reports/ui-prototype/SCREENSHOT_INDEX.md). |
| Kiểm tra trực quan ảnh chụp | **PASS (sau 1 vòng sửa & chụp lại)** | Phát hiện và sửa 3 điểm: chuyển mobile bottom nav sang `sticky bottom-0`, rút gọn `15/20 phút` 1 dòng trên mobile, tăng `viewBox` SVG bản đồ (`1100×340`) để nhãn node không chạm viền. |

## Kiểm chứng Phase 2.1 · Final Polish trước Gate 2 (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite build chia chunk sạch `0W` (`vendor-react 16.37 kB`, `vendor-ui 16.10 kB`, `vendor-motion 20.37 kB`, `index 108.16 kB` gzip). |
| `cd frontend && CI=true npm test` | **PASS (6/6)** | Kiểm toán contrast WCAG AA (`>= 4.5:1` Light & Dark), 0 `<Link><Button>` lồng nhau, full 5-card Flashcard multi-`Again`/`Hard` ledger, full Translation Q1 sai/Q2 đúng & Q1 đúng/Q2 sai, giữ draft/gợi ý qua cả Dictionary & Grammar Drawer, `Ctrl+K` & State Sheet. |
| `cd frontend && npm run test:e2e` | **PASS (34/34)** | 28 ảnh mới + 3 ảnh đối chiếu trước/sau tại [before-polish](../reports/ui-prototype/before-polish/), 0 tràn ngang `360/390/768/1280/1440px`, 0 `a>button`, clearance bottom nav trên mobile, full E2E Flashcards + Translation 2 chiều, mobile Dictionary quick-sheet, focus restoration sau `Escape` & `prefers-reduced-motion: reduce`. |
