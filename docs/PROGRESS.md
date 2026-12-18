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

## Cập nhật Phase 1.1 · Gate Hardening (18/12/2026)

Khắc phục toàn bộ 6 hạng mục từ external review trên baseline `c4c693df919df9988e91551f4424b81b2fcbce61`:
1. **Dictionary Packages:** bổ sung đầy đủ 7 tệp shard/index `.json.gz` hợp lệ (CC BY-SA 4.0 / CC BY 2.0 FR, tổng 577.862 B) vào [content/packages/v0.1.0-alpha/](../content/packages/v0.1.0-alpha/), tăng cường `verify-pack` kiểm thêm GZip integrity, `uncompressedBytes`, JSON, exact `recordCount`, `canonicalContentSha256` và `LICENSE_NOTICES.md`, kèm runbook tái tạo tại [DICTIONARY_PIPELINE.md](DICTIONARY_PIPELINE.md).
2. **Homograph xuyên nguồn, merge & form schema:** gắn `sourceId` vào `LexemeId` để S1/S2/S3 không gộp ngầm (`2.066` lexemes, `2.316` senses, `6.081` forms), bổ sung lệnh `normalize` và `merge` ghi 14 xung đột xuyên nguồn xác định, kiểm chứng đảo thứ tự `S7→S3→S2→S1` cho `0 diff`, và xuất đủ `FormIndexEntry` (`lexemeId`, `formNfc`, `features`, `sourceId`, `rank`).
3. **Source integrity & SafeDownloader:** kiểm `expectedSha256` + `expectedBytes` trước import cho cả tệp chính và đủ 3 tệp thành phần Tatoeba S7; `SafeDownloader` kiểm từng hop redirect theo allowlist, cấm HTTP downgrade, kiểm timeout tổng thể, kiểm SHA-256 trước atomic move và bảo toàn snapshot hợp lệ khi lỗi/ngắt.
4. **Bounded batches & đo hiệu năng:** chuyển `import` sang bounded batch (`BatchSize=250`), đo thực tế 73–3.319 ms và 3.8–13.8 MiB managed RAM.
5. **Kiểm thử & bằng chứng trung thực:** `15/15` xUnit tests PASS (`13 Fixture + 2 RealSnapshot`, `0 Skipped`, `0 Failed`); ghi nhận trung thực 5 cặp tra cứu form đạt `0/5` trên snapshot alpha 1 MiB (không tự chế dữ liệu) kèm kế hoạch mở rộng khi tải dump full S1/S2. Dừng chờ external review đóng Gate 1.

## Cập nhật Phase 2 · UI/UX Design System & Interactive Prototype (18/12/2026)

Gate 1 đã được external review chấp thuận. Hoàn thành `P02-01`, `P02-02`, `P02-03` và dừng tại Gate 2 (`P02-04 WAITING FOR OWNER UI APPROVAL`):
1. `P02-01`: Dựng `frontend/` (React 19, TypeScript strict, Vite 6, Tailwind CSS 4, Lucide, Motion, `@fontsource/be-vietnam-pro`), tokens Light/Dark riêng đạt WCAG AA, nhãn mạo từ `ArticlePill` kèm chữ, mascot cáo Fritz nguyên bản 5 biểu cảm (`idle`, `happy`, `encouragement`, `celebration`, `sleeping`) và `AppShell` responsive + `Ctrl/Cmd+K` + Focus Mode + trạng thái Loading/Empty/Error/Offline.
2. `P02-02`: Triển khai đủ 7 màn hình tương tác thật (`/`, `/map`, `/flashcards`, `/dictionary`, `/translation`, `/grammar`, `/result`), không nút chết, gắn nhãn trung thực Prototype Fixtures, không đánh dấu 10 mục Draft thành Reviewed, không giả lập AI/Auth/FSRS server.
3. `P02-03`: Đạt ESLint `0E/0W`, `tsc --noEmit`, Vite build (`106.97 kB gzip`), `6/6` Vitest RTL, `30/30` Playwright (chụp đủ 28 ảnh thật Desktop/Mobile × Light/Dark, 0 overflow tại `360/390/768/1280/1440px`, kiểm `Tab`/`Ctrl+K`/`Esc` & `prefers-reduced-motion`). Đã kiểm tra trực quan ảnh, sửa 3 lỗi tinh chỉnh (sticky mobile bottom nav, nhãn `15/20 phút`, khoảng cách chữ trên bản đồ SVG) và chụp lại toàn bộ 28 ảnh.
4. Dừng tại Gate 2 — chờ chủ dự án duyệt giao diện (`P02-04`) trước khi sang Phase 3.

## Cập nhật Phase 2.1 · Final Polish trước Gate 2 (18/12/2026)

Hoàn tất toàn bộ phản hồi external review trên baseline `df971cf`:
1. **Sửa lỗi tương tác & kiến trúc shadcn/ui:** bổ sung sổ kết quả từng câu (`resultsById`) cho `TranslationPage` và từng thẻ (`ratingsById`) cho `FlashcardPage` (tính chính xác đúng/cần xem lại/cần ôn lại và đầy đủ danh sách mục sai/khó, không còn phụ thuộc mục cuối); bổ sung **Grammar Drawer** ngay trong bài dịch (giữ nguyên draft, gợi ý, tiến độ); chuẩn hóa `components.json` + CVA + `@radix-ui/react-slot` (`Button asChild` loại 100% `<Link><Button>` lồng nhau) và `@radix-ui/react-dialog` (focus trap, `Escape`, focus restoration chuẩn WAI-ARIA); nâng contrast Light/Dark vượt chuẩn WCAG AA (`>= 4.5:1`, kiểm toán bằng test).
2. **Nâng cấp chất lượng giao diện:** Dashboard phân cấp Studio Hero + Study Rhythm Ribbon gọn gàng; Learning Map Adventure Journal có la bàn, đường đồng mức, landmark kiến trúc đặc trưng của các thành phố Đức và biểu tượng cáo Fritz; Mobile Dictionary có Quick Detail Sheet mở ngay khi chạm từ; bottom nav không che nội dung; tinh chỉnh micro-interactions qua `motion/react`.
3. **Kiểm thử & ảnh đối chiếu:** ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite code-split build `0W`, Vitest RTL `6/6 PASS`, Playwright `34/34 PASS` (28 ảnh mới + 3 ảnh `before-polish` đối chiếu trước/sau).
4. **Phê duyệt Gate 2 (`P02-04`):** Chủ dự án đã chính thức duyệt giao diện Phase 2.1 ngày **18/12/2026**.

## Cập nhật Phase 3 · Full-Stack Foundation, Auth, Firestore Security, Offline Sync, Retention & Settings (18/12/2026)

Hoàn thành toàn bộ `P03-01`..`P03-05` trong phạm vi **Emulator-ready** (0 VND chi phí, không tạo cloud project, không bật billing, không thiết kế lại UI đã duyệt):
1. **Xử lý 2 lỗi nhỏ còn lại từ Phase 2.1:** `TranslationPage` hủy kết quả chấm cũ khi sửa đáp án/chèn umlaut và yêu cầu chấm lại; `sheet.tsx` khôi phục focus chính xác về nút mở cho Dictionary Drawer và Grammar Drawer (đã thêm regression tests cả RTL và Playwright).
2. **`P03-01` Full-stack Foundation:** Dựng 5 project `.NET 10` Modular Monolith (`Domain`, `Application`, `Infrastructure`, `Api`, `Tests`) tích hợp vào `DeutschQuest.slnx` giữ nguyên `DataProcessor`; DI, FluentValidation, GlobalExceptionHandler (`ProblemDetails`), Serilog lọc nhạy cảm, giới hạn payload `256 KiB` (`413`), rate limiter `120 req/min`, OpenAPI `/openapi/v1.json`, `/health` nhẹ, `backend/Dockerfile` + `.dockerignore`, `.env.example`, `firebase.json` và `.github/workflows/ci.yml`.
3. **`P03-02` Firebase Auth, API & Firestore Security:** Triển khai `FirebaseAdminTokenVerifier`, UID allowlist (`401`/`403`), Production fail-closed guard, `firestore.rules` default-deny client (soạn qua subagent chuyên trách `firestore-rules-author`), `firestore.indexes.json` và `FirestoreUserDataStore` giao dịch nguyên tử.
4. **`P03-03` Offline-first & Sync Engine:** Triển khai Dexie tách namespace `DeutschQuest_Public` vs `DeutschQuest_User_<uid>`, ghi atomic settings + immutable outbox (`operationId`), multi-tab leader lock, retry backoff+jitter giữ nguyên `operationId` (`DuplicateReplay`), pull cursor hữu hạn + tombstones, conflict review UI (không ghi đè âm thầm), safe logout giữ nguyên outbox, và PWA Service Worker (`vite-plugin-pwa`) đặt `NetworkOnly` cho `/api/**` và Firebase endpoints.
5. **`P03-04` Retention, Checkpoint, Backup & Restore:** Triển khai `RetentionPolicyService` (ngưỡng ứng viên 180 ngày, không TTL/cron trả phí, không tự xóa lịch sử, chặn compact khi thiết bị thiếu ACK hoặc offline >180 ngày), từ chối stale epoch/expired receipt bằng `410 Gone`, checkpoint phân trang, backup JSON chuẩn kèm SHA-256 tải về máy, restore dry-run (`0` ghi DB) và restore có xác nhận tường minh (`confirmed=true`, chống cross-UID).
6. **`P03-05` Settings & User Profile:** Vertical slice dữ liệu thật đầu tiên với RHF+Zod, đồng bộ theme Light/Dark/System, curriculum contract trung thực `editionVerified: false`, sync/pending/conflict UI, backup/restore UI, cold-start banner và safe logout.
7. **Kiểm thử tổng lực & Gate 3 Hardening (sau Audit độc lập):** Sửa `GetRecordCountsAsync` sang Firestore `Count()` aggregation (bảo vệ quota Spark), sửa `PullChangesAsync` trả `410 Gone` khi cursor hết hạn/không tồn tại, bổ sung Job 3 `firebase-emulator-integration` vào `.github/workflows/ci.yml`, thêm test multi-tab leader lock (`withSyncLeaderLock`) & `E2E-05b` Confirmed Restore (`replace`, `confirmed=true`), hỗ trợ `E2E_OUT_DIR` và xóa sạch warning CORS trong jsdom. Kết quả cuối: Backend build `0W/0E`, NuGet audit `0` vulnerable, Backend unit `11/11 PASS`, Phase 1 DataProcessor `15/15 PASS`, Live Firebase Emulator + Rules `1/1 PASS`, Frontend `npm audit --omit=dev` `0` vulnerable, ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build `0W`, Vitest RTL `14/14 PASS`, Full-stack Playwright E2E `11/11 PASS`, Docker build & smoke test PASS. **Gate 3 đạt `DONE & VERIFIED (Emulator-ready)` — đã commit `d0cf7f1` lên `origin/master`.**

## Cập nhật Phase 4 · Offline Dictionary, 3-Layer Search & Pack Lifecycle (18/12/2026)

Hoàn thành toàn bộ `P04-01`..`P04-04` (`D03`, `D04`, `D05`, `D06`):
1. **`P04-01` Pack Loader & Integrity:** Phục vụ 2 gói thật `v0.1.0-alpha` tại `frontend/public/packs/v0.1.0-alpha/` (564 KiB nén), nâng `PublicDictionaryDatabase` (v2) với bảng phân phiên bản để nạp staging, kiểm SHA-256/kích thước/exact `recordCount`, kích hoạt nguyên tử và rollback giữ nguyên bản cũ nếu shard hỏng/hủy tải; có theo dõi storage quota (`navigator.storage.estimate`).
2. **`P04-02` 3-Layer Offline Search:** Triển khai `dictionarySearch.ts` (Cá nhân > Core > Extended), ưu tiên NFC & chữ hoa/umlaut chính xác, chuyển tự `ae/oe/ue/ss` thứ cấp, tra form `4.666` khóa, đảo Việt–Đức `1.765` khóa, bounded fuzzy, ví dụ song ngữ Tatoeba `470` câu kèm attribution, và gắn nhãn trung thực khi thiếu nghĩa Việt.
3. **`P04-03` Dictionary UI, QuickLookupDrawer & Personal Overlay:** Nối `DictionaryPage.tsx` và `QuickLookupDrawer.tsx` (dùng chung trong `TranslationPage.tsx`) vào Dexie offline thật; thêm tính năng ghi đè nghĩa cá nhân & lưu từ vào `DeutschQuest_User_<uid>.customWords` + `outbox` mà không bao giờ sửa gói công khai.
4. **`P04-04` Offline QA & Benchmark:** ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build `0W`, Vitest `18/18 PASS`, Playwright `6/6 PASS` khi tắt mạng hoàn toàn (`setOffline(true)`), **benchmark ấm `p50=31.7ms`, `p95=69.8ms`, `max=72.2ms` (`< 200ms`)**, chụp 4 ảnh thật Desktop/Mobile Light/Dark tại [reports/ui-phase4/](../reports/ui-phase4/SCREENSHOT_INDEX.md). **Gate 4 đạt `DONE & VERIFIED`.**

## Cập nhật Phase 5 · Vocabulary, FSRS-5 Smart Review & Learning Core (18/12/2026)

Hoàn thành toàn bộ `P05-01`..`P05-05` (`V01`..`V05`) đối xứng Backend `.NET 10` ↔ Frontend Dexie v3:
1. **`P05-01` Personal Decks & Import/Export:** Nâng `UserOfflineDatabase` lên v3 (`decks`, `vocabItems`, `reviewCards`, `learningEvents`, `studySessions`), đồng bộ tự động từ đã lưu ở Từ điển (`customWords`), CRUD từ cá nhân/yêu thích, nhập CSV/JSON có bước xem trước & khử trùng lặp, xuất CSV.
2. **`P05-02` & `P05-04` Deterministic ExerciseGenerator (`exgen-v1.0.0`, 0 AI) & 7 chế độ học:** Triển khai đối xứng [ExerciseGenerator.cs](../backend/DeutschQuest.Domain/Learning/ExerciseGenerator.cs) và [exerciseGenerator.ts](../frontend/src/lib/exerciseGenerator.ts); từ chối `Imported`/`Draft`, không bịa hình thái thiếu, lọc đồng nghĩa khỏi distractor MCQ, vô hiệu hóa trung thực chế độ 0 câu hợp lệ trong `FlashcardPage`.
3. **`P05-03` FSRS-5 Reference (`fsrs-5-ref-v1`):** Triển khai đối xứng [FsrsScheduler.cs](../backend/DeutschQuest.Domain/Learning/FsrsScheduler.cs) và [fsrsClient.ts](../frontend/src/lib/fsrsClient.ts) với 19 trọng số chuẩn, tách riêng 7 kỹ năng (`cardId = wordId::skill`), `ReplayCanonical` bất biến thứ tự theo `(OccurredAtUtc, EventId)` và an toàn DST.
4. **`P05-05` Learning Event Contract & Persistent Dashboard/Result:** Mở 3 API mới (`POST /api/v1/learning/events` idempotent `DuplicateReplay`, `GET /api/v1/learning/cards`, `POST /api/v1/learning/exercises/generate`); ghi sự kiện học atomic vào Dexie + outbox; `/result` khôi phục phiên gần nhất qua reload; `/dashboard` đọc số thẻ đến hạn, XP/phút thực và chứng cứ kỹ năng trung thực (`Chưa đủ chứng cứ` khi `< 3` lượt).
5. **Kiểm chứng:** Backend `dotnet build` (`0W/0E`) + `15/15` xUnit PASS, Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite build `0W` + Vitest `21/21 PASS`, Playwright `4/4 PASS` + 3 ảnh thật tại [reports/ui-phase5/screenshots/](../reports/ui-phase5/screenshots/). **Gate 5 đạt `DONE & VERIFIED`.**

## Cập nhật Phase 6 · Grammar Library, Personal Notebook, Curriculum & Content Manager (18/12/2026)

Hoàn thành toàn bộ `P06-01`..`P06-05` (`G01`, `G02`, `C01`, `C02`, `N01`):
1. **`P06-01` Grammar Library & Safe Markdown:** Triển khai `SafeMarkdown` (pure React AST không dùng `dangerouslySetInnerHTML`, hỗ trợ bảng Markdown, allowlist URL scheme `https/http/mailto//`, chặn tuyệt đối XSS) và nâng cấp `GrammarPage` với tìm kiếm/lọc theo `A1–B2`/cách (`Kasus`)/đã đánh dấu, lưu bền vững bài tập & bookmark gắn `publishedVersion` vào Dexie v4.
2. **`P06-02` Content Manager & Review Workflow:** Triển khai đối xứng [ContentWorkflowService.cs](../backend/DeutschQuest.Domain/Content/ContentWorkflowService.cs) ↔ [contentService.ts](../frontend/src/lib/contentService.ts) và [ContentManagerPage.tsx](../frontend/src/features/content/ContentManagerPage.tsx): CRUD Draft + live preview an toàn, luồng `Draft → Reviewed → Published / Rejected`, tạo `GrammarPublishedSnapshot` bất biến kèm SHA-256 hash, sửa bài đã xuất bản tự tạo Draft rev mới không sửa snapshot cũ, nhập/xuất JSON báo lỗi từng dòng.
3. **`P06-03` Curriculum Hierarchy:** Tích hợp danh mục Klett *Netzwerk neu* ISBN xác minh (`A1.1`–`B1.2`) + lộ trình B2 & Ausbildung độc lập (`unverified` / `user-defined` trung thực, không bịa tên chương); đổi giáo trình bảo toàn 100% lịch sử FSRS & ghi chú.
4. **`P06-04` Personal Notebook:** Triển khai [NotebookPage.tsx](../frontend/src/features/notebook/NotebookPage.tsx) (`/notebook`) ghi chú theo ngày/Kapitel/thẻ, bảng Markdown an toàn, ví dụ giáo viên, chuyển 1-click sang thẻ Flashcard cá nhân vào Dexie `vocabItems`, nhập/xuất JSON.
5. **Kiểm chứng:** Backend `dotnet build` (`0W/0E`) + `17/17` xUnit PASS, Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite PWA build + Vitest `24/24 PASS`, Playwright Phase 6 `4/4 PASS` + 4 ảnh thật tại [reports/ui-phase6/SCREENSHOT_INDEX.md](../reports/ui-phase6/SCREENSHOT_INDEX.md). **Gate 6 đạt `DONE & VERIFIED`.**

## Cập nhật Phase 7A · Translation Engine, Mistake Book & Mandatory Gemini Free Tier (18/12/2026)

Hoàn thành toàn bộ phạm vi **Software-ready** (`P07A-01`..`P07A-04`; `P07A-05` Live Gemini `BLOCKED` do chưa có `GEMINI_API_KEY`):
1. **Chấm dịch 2 chiều xác định (`VI ↔ DE`):** Triển khai đối xứng [TranslationModels.cs](../backend/DeutschQuest.Domain/Translation/TranslationModels.cs) ↔ [translationEngine.ts](../frontend/src/lib/translationEngine.ts) — chấp nhận phương án hợp lệ & biến thể cá nhân, phát hiện chữ hoa danh từ Đức (`CAPITALIZATION`) và sai mạo từ (`ARTICLE`), câu chưa chắc trả `NeedsReview` (`score: null`), diff từng từ, không dùng AI cho câu `Correct` tất định.
2. **Tích hợp thực sự Gemini Free Tier (`IAiProvider` / `GeminiProvider`):** Triển khai HTTP provider thật gọi `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` với key chỉ ở header `x-goog-api-key` backend, cấu trúc JSON validated, lọc `grammarRefs` theo allowlist, redact PII, đặt quota nguyên tử từng lần thử (kể cả retry), cache tách UID, circuit breaker và fail-closed trên `429`/`403`/timeout/JSON lỗi (không fallback trả phí).
3. **Nâng cấp `/translation` & Sổ lỗi sai `/mistakes`:** Nâng cấp `UserOfflineDatabase` lên v5 (`translationAttempts`, `personalVariants`, `mistakes`); thêm đổi hướng dịch `VI↔DE`, lưu biến thể cá nhân, khung AI Advisory có checkbox consent tường minh & trạng thái quota nội bộ; tạo mới [MistakeBookPage.tsx](../frontend/src/features/mistakes/MistakeBookPage.tsx) với đủ 10 nhóm lỗi chuẩn, link ngữ pháp và nút Luyện lại.
4. **Kiểm chứng:** Backend `21/21` xUnit PASS (`0W/0E`), Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite PWA build + Vitest `26/26 PASS`, Playwright Phase 7A `3/3 PASS` + 2 ảnh thật tại [reports/ui-phase7a/SCREENSHOT_INDEX.md](../reports/ui-phase7a/SCREENSHOT_INDEX.md). **Gate 7A đạt `DONE & VERIFIED (Software-ready)` · Live Gemini `BLOCKED` (0 VND).**

## Cập nhật Phase 7B · AI Learning Assistant (10 Intents) & Sentence Analyzer (18/12/2026)

Hoàn thành phạm vi **Software-ready** (`P07B-01`..`P07B-04`; `P07B-05` Live Gemini `BLOCKED` do chưa nạp `GEMINI_API_KEY`; chủ dự án xác nhận dùng API key Free Tier thay vì chạy model local trên Mac):
1. **Trợ lý học tập 10 Intents (`POST /api/v1/ai/assistant`):** Đủ 10 chế độ (`ExplainWord`..`VietnameseQa`), chỉ gửi ngữ cảnh tối thiểu (level/Kapitel/từ/lỗi, không gửi full DB), redact PII, lọc `grammarRefs`, mọi bản nháp sinh ra gắn `IsDraftOnly=true` và không tự publish.
2. **Sentence Analyzer (`POST /api/v1/ai/analyze-sentence` + `/ai-studio`):** `SentenceSpanValidator` kiểm offset UTF-16 không chồng lấn (bảo toàn umlaut/ß) & allowlist `linkedGrammarId`; bộ phân tích offline hỗ trợ chuẩn câu mẫu `Gestern habe ich meinem Freund ein Buch geschenkt.` (6 spans có màu kèm chữ), lưu trực tiếp sang `/notebook` và chuyển thành bản nháp Flashcard.
3. **Kiểm chứng:** Backend `24/24` xUnit PASS (`0W/0E`), Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite PWA build + Vitest `28/28 PASS`, Playwright Phase 7B `2/2 PASS` + 2 ảnh thật tại [reports/ui-phase7b/SCREENSHOT_INDEX.md](../reports/ui-phase7b/SCREENSHOT_INDEX.md). **Gate 7B đạt `DONE & VERIFIED (Software-ready)`.**

## Cập nhật Phase 8 · Analytics, Recommendations, Custom Session, Live Map & Gamification (19/12/2026)

Hoàn thành toàn bộ `P08-01`..`P08-05` (`L01`..`L08`) đối xứng Backend `.NET 10` ↔ Frontend Dexie v6:
1. **`MasteryEngine` & `WeaknessDetection`:** Yêu cầu tối thiểu 3 chứng cứ xác nhận (`InsufficientEvidence` khi `< 3`, không đánh dấu Unknown là Weak, tách lỗi `Apfel` `Article` khỏi `Meaning`, không tự tăng mastery bằng AI).
2. **`RecommendationEngine` & `DailyLearningPlan` (0 AI):** Chuẩn hóa trọng số cấu hình được (`35/30/20/15`), hỗ trợ Cold Start theo Kapitel đang học, giải thích lý do bằng tiếng Việt ngay trên `DashboardPage`.
3. **Custom Study Session & Live Learning Map:** Phiên học tự chọn lưu trạng thái tạm dừng/tiếp tục bền vững qua reload (`customSessionState` Dexie v6, tùy chọn không bắt buộc nghe); `LearningMapPage` nối tiến độ thật từ Dexie và giữ chọn tự do mọi chặng.
4. **Gamification & Cửa hàng Cáo Fritz (`/rewards`):** XP idempotent chống cộng trùng, Streak lịch ngày tường minh + Streak Freeze tự bảo vệ chuỗi khi lỡ 1 ngày, cửa hàng Münzen ảo mua nguyên tử chặn số dư âm (0 tiền thật, 0 mạng sống ép buộc).
5. **Kiểm chứng:** Backend `27/27` xUnit PASS (`0W/0E`), Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite PWA build + Vitest `30/30 PASS`, Playwright Phase 8 `3/3 PASS` + 3 ảnh thật tại [reports/ui-phase8/SCREENSHOT_INDEX.md](../reports/ui-phase8/SCREENSHOT_INDEX.md). **Gate 8 đạt `DONE & VERIFIED`.**

## Cập nhật Phase 8.5 · Real A1 Content Bank Production & Automated QA (19/12/2026)

Biên soạn nguyên bản và tích hợp trực tiếp kho nội dung tiếng Đức A1 thật (`a1-bank-v1.0.0`, 100% không sao chép sách bản quyền) vào giao diện học:
1. **Quy mô thực tế đo được (`node scripts/build-and-qa-a1-bank.mjs` — `0` lỗi QA):**
   - **300 từ vựng A1 duy nhất** trải đều **15 chủ đề đời sống & Ausbildung** (20 từ/chủ đề), gồm **60 động từ** đầy đủ trợ động từ `haben`/`sein` + `Partizip II` + chia hiện tại, **184 danh từ** đủ `der`/`die`/`das` + số nhiều, **56 tính từ/trạng từ/cụm từ**, kèm ví dụ song ngữ DE–VI cho toàn bộ 300 mục.
   - **15 bài ngữ pháp A1–A2 hoàn chỉnh** (`Präsens`, `V2`, `Artikel`, `Akkusativ`, `Dativ`, `Possessivartikel`, `Modalverben`, `Trennbare Verben`, `Perfekt`, `Präteritum sein/haben`, `Imperativ`, `Wechselpräpositionen`, `Negation nicht/kein`, `Nebensätze weil/dass/wenn`, `Komparativ & Superlativ`) kèm **150 bài tập có đáp án & giải thích tiếng Việt** (10 bài/chủ điểm).
   - **300 câu luyện dịch 2 chiều** (**150 `VI → DE`** + **150 `DE → VI`**) liên kết `grammarId` hợp lệ, gợi ý theo hình thái từ.
2. **Tích hợp UI & Kiểm chứng:** Nối `/packs/a1-bank-v1/` vào `/flashcards` (nút nạp 300 từ + lọc 15 chủ đề), `/grammar` (tự nạp đủ 15 bài / 150 bài tập), `/translation` (chọn chủ đề / toàn bộ 150 câu mỗi hướng). Vitest `30/30 PASS`, Playwright Phase 8.5 `3/3 PASS`. Báo cáo SHA-256 tại [a1-bank-qa-report.md](../reports/content/a1-bank-qa-report.md).
3. **Ghi nhận trung thực:** Đạt **Automated QA PASS (`0` lỗi)** và sẵn sàng học ngay dưới nguồn `Original-DeutschQuest`; trạng thái duyệt song ngữ thủ công độc lập ghi trung thực `PENDING_OWNER_SPOT_CHECK`.

## Cập nhật Phase 9 · Hardening, Full Regression & Deployment Readiness (19/12/2026)

Hoàn tất toàn bộ phạm vi độc lập của Phase 9 (`P09-01`..`P09-05`, giữ `0 VND`, không deploy cloud khi chưa được phép):
1. **Cấu hình triển khai sẵn sàng:** Tạo `frontend/public/_redirects` (SPA fallback), `frontend/public/_headers` (security headers & cache policy), `render.yaml` (Render Free Docker blueprint, không addon trả phí) và nâng `backend/Dockerfile` hỗ trợ biến `$PORT` động dưới user non-root.
2. **Tổng kiểm thử hồi quy & bảo mật:** `.NET 10` `42/42` xUnit PASS (`0W/0E`, `0` vulnerable NuGet), Docker non-root `$PORT=8099` smoke PASS (`health=200`, `me=401`, `openapi=200`), `npm audit --omit=dev` `0` lỗ hổng, Frontend Vitest `30/30` PASS, toàn bộ **7 bộ Playwright E2E (Phases 4→8.5) đạt 25/25 PASS** (`p95=80.1ms`), A1 Content QA `0` lỗi, git hygiene sạch.
3. **Báo cáo phát hành trung thực:** Xuất [PHASE_09_RELEASE_AUDIT.md](../reports/release/PHASE_09_RELEASE_AUDIT.md) — **Software-ready & Full Local/Tailscale Ready: `PASS`**; **Cloud Live Hosted Firebase / Live Gemini: `BLOCKED`** (chưa tạo cloud project/key, chi phí `0 VND`).

## Cập nhật Phase 10–11 & Chế độ Local Single-User (Không cần đăng nhập) · 19/12/2026

Hoàn thiện toàn bộ các tính năng còn lại theo yêu cầu sử dụng cá nhân cục bộ (0 VND, không cần đăng nhập Firebase):
1. **Chế độ Local không cần đăng nhập (`ProtectedRoute`, `AppShell`, `SettingsPage`):** Mặc định `VITE_REQUIRE_AUTH !== 'true'` cho phép mở thẳng `/settings`, lưu cài đặt vào Dexie cục bộ `guest-local` và xuất bản sao lưu JSON 1 chạm mà không chặn login; vẫn bảo toàn đầy đủ trạng thái bảo mật `access_denied` (403), `session_expired` (401) và chế độ Cloud khi bật `VITE_REQUIRE_AUTH=true`.
2. **Phase 10 — `/studio` (`SkillsStudioPage.tsx`):** Luyện nghe chép chính tả (`de-DE` Web Speech API với tốc độ `0.75x/1x`, hiện transcript, bàn phím umlaut và chấm diff), Writing Studio (3 đề viết A1–Ausbildung, bộ đếm từ, hẹn giờ, lưu nháp local, bài mẫu) và Ausbildung Hub (Checklist hồ sơ CV/Anmeldung/Visa + bộ câu hỏi phỏng vấn Vorstellungsgespräch).
3. **Phase 11 — `/exam` (`ExamCenterPage.tsx`):** Placement Test ước lượng trình độ A1–B2 (ghi chú trung thực chỉ mang tính tham khảo nội bộ, không phải chứng chỉ CEFR) và Thi thử mô phỏng Goethe/TELC/ÖSD có đồng hồ đếm ngược, chấm điểm và lưu lịch sử cục bộ.
4. **Kiểm chứng:** ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build `0W`, Vitest `30/30 PASS`, Playwright `run-phase10-11-e2e.mjs` `3/3 PASS` (nâng tổng E2E lên **28/28 PASS**).
