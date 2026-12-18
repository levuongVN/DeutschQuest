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
