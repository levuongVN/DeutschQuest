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

## Kiểm chứng Phase 3 · Full-Stack, Auth, Firestore Security, Offline Sync, Retention & Settings (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)` trên toàn bộ 7 projects (giữ nguyên Phase 1 `DataProcessor`). |
| `dotnet list DeutschQuest.slnx package --vulnerable --include-transitive` | **PASS** | **0 vulnerable packages** trên tất cả 7 `.NET` projects (đã pin `Microsoft.OpenApi 2.7.5`). |
| `dotnet test tests/DeutschQuest.DataProcessor.Tests/DeutschQuest.DataProcessor.Tests.csproj --no-build` | **PASS (15/15)** | 15 passed, 0 failed, 0 skipped (regression Phase 1.1). |
| `dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category!=Emulator"` | **PASS (11/11)** | 11 passed, 0 failed, 0 skipped: `/health` & `/openapi/v1.json`, `401`/`403` allowlist, cross-UID isolation (User A vs B), invalid payload & batch >50 (`400`), request >256 KiB (`413`), lost ACK `DuplicateReplay`, stale revision `Conflict`, tombstone `TombstoneRejected`, pull bounded pagination + tombstones, device offline >180d & missing ACK chặn compaction, stale epoch / expired receipt `410 Gone` + checkpoint, backup SHA-256 + dry-run `0` writes + confirmed restore, Production fail-closed guard. |
| `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category=Emulator"` | **PASS (1/1)** | Kiểm chứng thực tế với Firebase Auth Emulator (`9099`) & Firestore Emulator (`8080`): `FirebaseAdminTokenVerifier` xác minh ID token thật, Unlisted User C nhận `403`, User A lưu & đọc lại từ Firestore Emulator, `Count()` aggregation trên `/retention/status` trả `1/1`, expired cursor trên `/sync/pull` trả **`410 Gone`**, User B cô lập hoàn toàn, và `firestore.rules` chặn client trực tiếp với **`403 PERMISSION_DENIED`** cho cả GET và PATCH. |
| `cd frontend && npm audit --omit=dev` | **PASS** | **0 vulnerabilities** trên toàn bộ runtime/production dependencies. (Dev-only `npm audit`: còn 15 cảnh báo ở tooling dev `vitest`/`tinypool`/`tar`/`typescript-eslint`, ghi nhận tại [KNOWN_ISSUES.md](KNOWN_ISSUES.md).) |
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build `0W` (`dist/sw.js` sinh thành công với 22 entries public shell, `NetworkOnly` cho `/api/**` & Firebase). |
| `cd frontend && CI=true npm test` | **PASS (14/14)** | `PrototypeApp.test.tsx` (`8/8`, gồm 2 regression tests Phase 2.1) + `OfflineSyncAndSettings.test.tsx` (`6/6`, 0 stderr warning, gồm multi-tab leader lock `withSyncLeaderLock` trả `outcome: 'locked'`, atomic outbox & lost ACK retry giữ nguyên `operationId`, UID isolation & safe logout warning giữ outbox, conflict UI side-by-side, backup dry-run preview & checkbox confirm, ProtectedRoute `403`/`401`). |
| `E2E_FRONTEND_URL=http://127.0.0.1:4173 E2E_API_URL=http://127.0.0.1:5088 E2E_AUTH_EMU_URL=http://127.0.0.1:9099 node frontend/e2e/run-phase3-e2e.mjs` | **PASS (11/11)** | Chạy full-stack thật (Vite PWA + Firebase Auth Emulator + `.NET 10 API` + Firestore Emulator): `E2E-01`..`E2E-09` + **`E2E-05b` Confirmed Restore (`replace`, `confirmed=true`)** xác minh khôi phục thật vào Firestore Emulator qua reload; hỗ trợ `E2E_OUT_DIR` tùy biến. Chụp **13 ảnh thật** tại [SCREENSHOT_INDEX.md](../reports/ui-phase3/SCREENSHOT_INDEX.md). |
| `docker build -f backend/Dockerfile -t deutschquest-api:phase3 .` + smoke test container | **PASS** | Build thành công (`5.5s`, context `3.14 kB`); container trả `/health -> 200 OK`, `/api/v1/me -> 401 Unauthorized`. |
| Live Google Sign-in & Firebase Hosted Firestore | **BLOCKED** | Chưa tạo Firebase Hosted project thật, chưa kích hoạt billing, giữ 0 VND. |
| Live Gemini AI & Cloud Deploy | **NOT RUN / BLOCKED** | Thuộc Phase 7A/7B và Phase 9; không gọi AI hay deploy cloud trong Phase 3. |

## Kiểm chứng Phase 4 · Offline Dictionary, 3-Layer Search & Pack Lifecycle (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build `0W` (phục vụ `/packs/v0.1.0-alpha/**` kèm `CacheFirst` SW). |
| `cd frontend && CI=true npm test` | **PASS (18/18)** | `PrototypeApp.test.tsx` (`8/8`) + `OfflineSyncAndSettings.test.tsx` (`6/6`) + `DictionaryPackAndSearch.test.tsx` (`4/4` trên shard thật `v0.1.0-alpha`: cài đặt 2 gói `2.066` lexemes / `4.666` form keys / `1.765` VI-reverse / `470` Tatoeba với SHA-256 & exact count; từ chối shard bị sửa 1 byte & rollback bảo toàn bản cũ; chuyển tự `zwoelfjaehriger→zwölfjähriger`, form index, VI-DE reverse, `missingViLabel` trung thực; Personal Override ưu tiên cao nhất, không sửa `DeutschQuest_Public`, cô lập UID A/B). |
| `E2E_FRONTEND_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase4-e2e.mjs` | **PASS (6/6)** | `P4-E2E-01` Nạp thật 2 gói alpha vào Dexie kèm attribution `CC BY-SA 4.0 / CC BY 2.0 FR`; `P4-E2E-02` Tắt mạng (`setOffline(true)`) tra cứu DE-VI / chuyển tự umlaut / VI-DE reverse thành công; `P4-E2E-03` Personal Override hoạt động offline; `P4-E2E-04` **Benchmark 25 truy vấn offline ấm: `p50=31.7ms`, `p95=69.8ms`, `max=72.2ms` (đạt mục tiêu `< 200ms`)**; `P4-E2E-05` `QuickLookupDrawer` dùng chung trong `/translation` tra cứu Dexie offline và giữ nguyên bản nháp; `P4-E2E-06` Mobile `390×844` `0` overflow. [benchmark.json](../reports/ui-phase4/benchmark.json) · [SCREENSHOT_INDEX.md](../reports/ui-phase4/SCREENSHOT_INDEX.md). |

## Kiểm chứng Phase 5 · Vocabulary, FSRS-5 Smart Review & Learning Core (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)` trên toàn bộ 7 projects (bổ sung `FsrsScheduler`, `ExerciseGenerator`, `LearningApplicationService`, `/api/v1/learning/*`). |
| `dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category!=Emulator"` | **PASS (15/15)** | 15 passed, 0 failed, 0 skipped: thêm 4 test mới trong [LearningAndFsrsTests.cs](../backend/DeutschQuest.Tests/LearningAndFsrsTests.cs) (golden FSRS-5 vectors, canonical replay bất biến thứ tự & an toàn DST, `ExerciseGenerator` từ chối Draft/Imported + thiếu trường + lọc distractor đồng nghĩa + seed xác định, API `/api/v1/learning/events` idempotent `DuplicateReplay` & tách thẻ theo kỹ năng). |
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build `0W`. |
| `cd frontend && CI=true npm test` | **PASS (21/21)** | 4 file test qua hết (`PrototypeApp` 8/8, `OfflineSyncAndSettings` 6/6, `DictionaryPackAndSearch` 4/4, `VocabularyAndFsrs` 3/3 — xác minh FSRS-5 TS↔C# golden parity, `ExerciseGenerator` rules, CSV import preview dedup & atomic idempotent learning events). |
| `BASE_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase5-e2e.mjs` | **PASS (4/4)** | `P5-E2E-01` Deck CSV import preview khử trùng `Apfel` & nhập `Tisch` vào IndexedDB (`Hợp lệ mới: 1 · Trùng lặp bỏ qua: 1 · Lỗi: 0`); `P5-E2E-02` Phiên Flashcard FSRS offline lưu Dexie & giữ nguyên kết quả `/result` sau reload (`Đúng 3/5 · Cần xem lại 1 · Cần ôn lại 1`); `P5-E2E-03` Dashboard đọc thống kê FSRS thật từ Dexie (`56 XP (1 phiên)`, `4/9 từ`, hiển thị chứng cứ kỹ năng trung thực); `P5-E2E-04` Chế độ `Article` chấm điểm & ghi nhận kỹ năng `Article` riêng biệt. 3 ảnh thật tại [reports/ui-phase5/screenshots/](../reports/ui-phase5/screenshots/). |

## Kiểm chứng Phase 6 · Grammar Library, Personal Notebook, Curriculum & Content Manager (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)` trên toàn bộ 7 projects (bổ sung `ContentWorkflowService`, `ContentApplicationService`, `/api/v1/content/*`). |
| `dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category!=Emulator"` | **PASS (17/17)** | 17 passed, 0 failed, 0 skipped: thêm 2 test mới trong [ContentAndCurriculumTests.cs](../backend/DeutschQuest.Tests/ContentAndCurriculumTests.cs) (chặn XSS/bài tập lỗi, snapshot `Published` bất biến khi sửa Draft v2, API chuyển đổi giáo trình sang B2 độc lập giữ nguyên 100% lịch sử thẻ FSRS). |
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build thành công (lazy code-split `NotebookPage` 4.66 kB gzip & `ContentManagerPage` 5.38 kB gzip). |
| `cd frontend && CI=true npm test` | **PASS (24/24)** | 5 file test qua hết (`GrammarNotebookContent.test.tsx` 3/3: chặn XSS `<script>`/`javascript:`/`onerror`/`<iframe>`, render bảng Markdown an toàn, luồng Draft→Reviewed→Published bất biến + báo lỗi dòng JSON import hỏng, chuyển Sổ tay→Flashcard cá nhân & đổi giáo trình giữ nguyên lịch sử FSRS). |
| `BASE_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase6-e2e.mjs` | **PASS (4/4)** | `P6-E2E-01` Content Manager chặn XSS + tạo Draft→Review→Publish snapshot v1; `P6-E2E-02` Làm bài & đánh dấu trên `/grammar` bền vững qua reload (`1/1 đúng`, `Đã đánh dấu bài`); `P6-E2E-03` Sổ tay cá nhân bảng Markdown + chuyển thành thẻ Flashcard `"kennen"`; `P6-E2E-04` Chuyển giáo trình sang B2 độc lập với trạng thái ánh xạ trung thực. 4 ảnh thật tại [reports/ui-phase6/SCREENSHOT_INDEX.md](../reports/ui-phase6/SCREENSHOT_INDEX.md). |

## Kiểm chứng Phase 7A · Translation Engine, Mistake Book & Mandatory Gemini Free Tier (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)` trên toàn bộ 7 projects. |
| `dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category!=Emulator"` | **PASS (21/21)** | 21 passed, 0 failed, 0 skipped: thêm 4 test mới trong [TranslationAndAiTests.cs](../backend/DeutschQuest.Tests/TranslationAndAiTests.cs) (golden corpus 2 chiều VI↔DE + personal variants + capitalization/article `NeedsReview`, `GeminiProvider` HTTP contract qua test-double kiểm `x-goog-api-key` header + cache UID không tốn quota + `429` fail-closed fallback, `AiResponseValidator` redact PII & chặn score ngoài 0..100, API `/translation/evaluate`, `/ai/quota`, `/mistakes`). |
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build thành công (`MistakeBookPage` lazy-loaded 2.25 kB gzip). |
| `cd frontend && CI=true npm test` | **PASS (26/26)** | 6 file test qua hết (gồm [TranslationAndMistakes.test.tsx](../frontend/src/__tests__/TranslationAndMistakes.test.tsx) 2/2: đủ 10 nhóm lỗi, chấm 2 chiều VI↔DE, lưu biến thể cá nhân, tự đánh dấu khắc phục khi làm lại đúng). |
| `BASE_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase7a-e2e.mjs` | **PASS (3/3)** | `P7A-E2E-01` Chấm VI→DE có word diff + checkbox consent + fallback an toàn khi offline/chưa có key; `P7A-E2E-02` Đổi sang DE→VI chấm đúng; `P7A-E2E-03` Sổ lỗi sai `/mistakes` hiển thị lỗi đã lưu, đủ 10 nhóm lọc, link ngữ pháp & luyện lại. 2 ảnh thật tại [reports/ui-phase7a/SCREENSHOT_INDEX.md](../reports/ui-phase7a/SCREENSHOT_INDEX.md). |
| `P07A-05` Live Gemini Free Tier Smoke Test (`A07`) | **BLOCKED** | Chưa có `GEMINI_API_KEY` thật trong môi trường; không giả lập kết quả live. Chi phí thực tế: `0 VND`. |

## Kiểm chứng Phase 7B · AI Learning Assistant (10 Intents) & Sentence Analyzer (18/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)` trên toàn bộ 7 projects. |
| `dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category!=Emulator"` | **PASS (24/24)** | 24 passed, 0 failed, 0 skipped: thêm 3 test mới trong [AiAssistantAndAnalyzerTests.cs](../backend/DeutschQuest.Tests/AiAssistantAndAnalyzerTests.cs) (câu mẫu chuẩn `Gestern habe ich meinem Freund ein Buch geschenkt.`, chặn overlap/out-of-bounds trên câu có umlaut, đủ 10 intents + lọc `grammarRefs` + `IsDraftOnly=true`, API `/ai/assistant` & `/ai/analyze-sentence` fallback an toàn). |
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build thành công (`AiAssistantPage` lazy-loaded 6.48 kB gzip). |
| `cd frontend && CI=true npm test` | **PASS (28/28)** | 7 file test qua hết (gồm [AiAssistantAndAnalyzer.test.tsx](../frontend/src/__tests__/AiAssistantAndAnalyzer.test.tsx) 2/2). |
| `BASE_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase7b-e2e.mjs` | **PASS (2/2)** | `P7B-E2E-01` Trợ lý 10 intents + nhãn `Draft only`/`Advisory only`; `P7B-E2E-02` Sentence Analyzer hiển thị 6 spans, mở chi tiết Dativ, lưu sang `/notebook` bền vững & chuyển bản nháp Flashcard. 2 ảnh thật tại [reports/ui-phase7b/SCREENSHOT_INDEX.md](../reports/ui-phase7b/SCREENSHOT_INDEX.md). |
| `P07B-05` Live Gemini Assistant & Analyzer Smoke (`A07`) | **BLOCKED** | Chưa có `GEMINI_API_KEY` thật; chi phí thực tế `0 VND`. |

## Kiểm chứng Phase 8 · Analytics, Recommendations, Custom Session, Live Map & Gamification (19/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx --no-restore -m:1 -nr:false` | **PASS** | `0 Warning(s)`, `0 Error(s)` trên toàn bộ 7 projects. |
| `dotnet test backend/DeutschQuest.Tests/DeutschQuest.Tests.csproj --no-build --filter "Category!=Emulator"` | **PASS (27/27)** | 27 passed, 0 failed, 0 skipped: thêm 3 test mới trong [AnalyticsAndGamificationTests.cs](../backend/DeutschQuest.Tests/AnalyticsAndGamificationTests.cs) (chặn thành thạo khi `< 3` mẫu, tách lỗi `Apfel` `Article` khỏi `Meaning`, trọng số 35/30/20/15 chuẩn hóa, XP idempotent không cộng trùng, Streak Freeze tự bảo vệ chuỗi khi lỡ 1 ngày, mua hàng Münzen nguyên tử chặn số dư âm, API `/analytics/overview` & `/gamification/*`). |
| `cd frontend && npm run lint && npm run typecheck && npm run build` | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build thành công (`RewardsPage` lazy-loaded 2.17 kB gzip). |
| `cd frontend && CI=true npm test` | **PASS (30/30)** | 8 file test qua hết (gồm [AnalyticsAndRewards.test.tsx](../frontend/src/__tests__/AnalyticsAndRewards.test.tsx) 2/2). |
| `BASE_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase8-e2e.mjs` | **PASS (3/3)** | `P8-E2E-01` Kế hoạch đề xuất 35/30/20/15 + Custom Session tạm dừng bền vững qua reload; `P8-E2E-02` Cửa hàng Münzen mua khăn choàng (40), mặc cho Fritz & chặn mua ba lô khi thiếu tiền (`10 Münzen < 60`); `P8-E2E-03` Bản đồ hành trình hiển thị `Tiến độ thật` & chọn chặng tự do. 3 ảnh thật tại [reports/ui-phase8/SCREENSHOT_INDEX.md](../reports/ui-phase8/SCREENSHOT_INDEX.md). |

## Kiểm chứng Phase 8.5 · Real A1 Content Bank (19/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `node scripts/build-and-qa-a1-bank.mjs` | **PASS (0 defects)** | Xuất `content/a1-bank/` + `frontend/public/packs/a1-bank-v1/` kèm SHA-256: **300 từ A1 (60 động từ, 184 danh từ, 56 tính từ/khác; 15 chủ đề)**, **15 bài ngữ pháp / 150 bài tập**, **300 câu dịch 2 chiều** (150 VI→DE + 150 DE→VI). [a1-bank-qa-report.md](../reports/content/a1-bank-qa-report.md) |
| `BASE_URL=http://127.0.0.1:4173 node frontend/e2e/run-phase85-e2e.mjs` | **PASS (3/3)** | `P85-E2E-01` Nạp 300 từ A1 & lọc chủ đề Ausbildung; `P85-E2E-02` `/grammar` nạp đủ 15 bài (150 bài tập); `P85-E2E-03` `/translation` nạp đủ 150 câu VI→DE + 150 câu DE→VI. |

## Kiểm chứng tổng lực Phase 9 · Release Audit & Hardening (19/12/2026)

| Lệnh / Hạng mục | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `dotnet build DeutschQuest.slnx` + DataProcessor `15/15` + API `27/27` | **PASS (42/42 · 0W/0E)** | Toàn bộ 7 projects xanh; `dotnet list ... --vulnerable --include-transitive`: **0 vulnerable packages**. |
| `docker build -f backend/Dockerfile -t deutschquest-api:phase9 .` + `PORT=8099` smoke | **PASS** | Non-root `$APP_UID` + `$PORT` động: `GET /health -> 200`, `GET /api/v1/me -> 401`, `GET /openapi/v1.json -> 200`. |
| `cd frontend && npm audit --omit=dev && npm run lint && npm run typecheck && npm run build && CI=true npm test` | **PASS (30/30)** | `0` prod vulnerabilities, `0` lint/TS errors, `dist/sw.js` 27 precache entries (`1484.32 KiB`), Vitest `30/30 PASS` (`8` files). |
| Consolidated Playwright E2E (Phases 4 + 5 + 6 + 7A + 7B + 8 + 8.5) | **PASS (25/25)** | 6/6 (Phase 4, `p50=22ms, p95=80.1ms`) + 4/4 (Phase 5) + 4/4 (Phase 6) + 3/3 (Phase 7A) + 2/2 (Phase 7B) + 3/3 (Phase 8) + 3/3 (Phase 8.5) — 100% PASS trong 1 lượt chạy liên tục. |
| Cloud Production Deploy & Live Gemini/Firebase Hosted Smoke | **BLOCKED** | Chưa có cloud credentials / `GEMINI_API_KEY` và chưa có yêu cầu deploy cloud; giữ nguyên `0 VND`. Chi tiết: [PHASE_09_RELEASE_AUDIT.md](../reports/release/PHASE_09_RELEASE_AUDIT.md). |
