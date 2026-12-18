# Sổ task

## Phase 0 · Discovery (DONE)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P00-01 / F01 | Kiểm repo/toolchain, nguồn, matrix Free Tier, tách quota tài khoản. [Budget](FREE_TIER_BUDGET.md) · [Môi trường](TECH_STACK.md) | PASS discovery công khai, BLOCKED kiểm account |
| P00-02 / F01,C01 | Audit 8 nguồn, dữ liệu thật và ISBN. [Registry](../reports/data-audit/README.md) · [Curriculum](CURRICULUM.md) | PASS discovery 10/10 cho chủ đề tự biên soạn. 0/10 reviewed. Edition thực học còn mở cho C01. [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md) |
| P00-03 / F01,Q04 | ADR, drafts API/schema/sync, retention, FSRS, AI bắt buộc, cost model. [Quyết định](DECISIONS.md) | PASS cho tài liệu thiết kế |
| P00-04 / Q04 | Seed ma trận, test IDs, backlog, trạng thái và handoff. [Traceability](REQUIREMENTS_TRACEABILITY.md) · [Kiểm chứng](TESTING.md) | PASS cho baseline |

## Phase 1 · DataProcessor & Dictionary Packages (DONE — Tool-ready & Source-ready; Content-ready tách riêng ở Phase 8.5)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P01-01 / D01 | CLI `.NET 10`, source registry, adapters streaming (JSONL/GZ/PART, JSON, CSV, XLSX, SQLite, Tatoeba BZ2, StarDict read-only), safe downloader, `audit` khớp 100% số đếm Phase 0. [Audit CLI](../reports/data-audit/dataprocessor-audit.md) | DONE · PASS |
| P01-02 / D02 | Staging SQLite offline (parameterized SQL), NFC, giữ nguyên hoa/umlaut (`Maße`≠`Masse`), tách homograph, liên kết forms, cổng bản quyền chặn S4/S5/S6/S8 xuất công khai, rerun không trùng. [PipelineService](../tools/DeutschQuest.DataProcessor/Services/PipelineService.cs) | DONE · PASS |
| P01-03 / D03 | Xuất gói tách theo giấy phép (`cc-by-sa-wiktionary`, `cc-by-tatoeba`), 4 chỉ mục (`exact`, `prefix`, `form`, `vi-reverse`), GZip xác định (0 diff giữa 2 lần chạy độc lập), shard 31–183 KiB (`< 25 MiB`), `manifest.json` SHA-256 + `LICENSE_NOTICES.md` + `verify-pack`. [Pipeline](DICTIONARY_PIPELINE.md) | DONE · PASS |
| P01-04 / Q02 | Schema nội dung + 6 lệnh `content audit|validate|coverage|duplicates|export|report`, máy trạng thái duyệt, tự hủy duyệt khi sửa, bất biến `Published`, kiểm trùng/thiếu đáp án/link hỏng/giấy phép, báo trung thực `0/300` A1 reviewed. [ContentQaService](../tools/DeutschQuest.DataProcessor/Services/ContentQaService.cs) | DONE · PASS (Content-ready BLOCKED theo thiết kế) |
| P01-1.1 / D01,D02,D03 | Gate Hardening theo external review: commit đủ 7 shard `.json.gz`, tăng cường `verify-pack` (GZip/count/canonical), `LexemeId` gắn `sourceId` + bất biến thứ tự import + 14 `conflicts`, đủ `FormIndexEntry`, kiểm SHA/bytes đủ 3 tệp S7 trước import, `SafeDownloader` redirect allowlist + bảo toàn snapshot, bounded batch `250`, tách `Fixture`/`RealSnapshot` 15/15 PASS (0 Skipped), báo trung thực 0/5 form trên alpha 1 MiB. [Quality Gates](QUALITY_GATES.md) | DONE · PASS (đề xuất đóng Gate 1 sau external review) |

## Phase 2 · UI/UX Design System & Interactive Prototype (P02-01..P02-03 DONE · P02-04 WAITING FOR OWNER UI APPROVAL)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P02-01 / U02 | Semantic tokens Light/Dark WCAG AA, `Be Vietnam Pro` self-hosted, mascot cáo Fritz 5 biểu cảm nguyên bản, AppShell responsive (desktop sidebar / tablet drawer / mobile bottom nav / Focus Mode / `Ctrl+K`). [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | DONE · PASS |
| P02-02 / U01 | 7 màn hình tương tác thật (`/`, `/map`, `/flashcards`, `/dictionary`, `/translation`, `/grammar`, `/result`), trạng thái Loading/Empty/Error/Offline, phân biệt rõ Prototype Fixtures vs Reviewed. [App.tsx](../frontend/src/App.tsx) | DONE · PASS |
| P02-03 / U01,U02 | Phase 2.1 Final Polish: ESLint `0E/0W`, `tsc --noEmit`, Vite code-split `0W`, `6/6` Vitest RTL (WCAG AA contrast + full ledgers), `34/34` Playwright (28 ảnh mới + 3 ảnh trước/sau, 0 overflow `360–1440px`, 0 `a>button`, mobile clearance, full Flashcards/Translation E2E, Dictionary & Grammar Drawer giữ draft, focus restoration). [SCREENSHOT_INDEX.md](../reports/ui-prototype/SCREENSHOT_INDEX.md) | DONE · PASS |
| P02-04 / U01 | Chủ dự án review 28 ảnh & prototype tương tác, ký duyệt hướng giao diện tổng thể trước khi sang UI Phase 3+ | **DONE · OWNER-APPROVED (18/12/2026)** |

## Phase 3 · Full-Stack Foundation, Auth, Security, Offline Sync, Retention & Settings (DONE — Emulator-ready · WAITING FOR EXTERNAL REVIEW)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P03-00 (P2.1 Fixes) | Sửa 2 lỗi nhỏ Phase 2.1 (vô hiệu hóa kết quả dịch cũ khi sửa đáp án; focus restoration Dictionary/Grammar Drawer) + regression tests RTL & Playwright (`E2E-08a`, `E2E-08b`). [TranslationPage.tsx](../frontend/src/features/translation/TranslationPage.tsx) · [sheet.tsx](../frontend/src/components/ui/sheet.tsx) | **DONE · PASS** |
| P03-01 / F02 | Modular Monolith `.NET 10` (5 backend projects trong `DeutschQuest.slnx` giữ nguyên `DataProcessor`), FluentValidation, ProblemDetails, Serilog, OpenAPI, `/health`, 256 KiB cap, Docker + smoke test, `.env.example`, `firebase.json`, CI workflow, Frontend PWA + TanStack Query + Zustand + Axios + RHF/Zod + Dexie. [ARCHITECTURE.md](ARCHITECTURE.md) | **DONE · PASS** |
| P03-02 / F03,F04 | Firebase Auth Google + Emulator (Dev/Test only; Production fail-closed), `FirebaseAdminTokenVerifier`, UID allowlist (`401`/`403`), API-only Firestore, `firestore.rules` default-deny client, `firestore.indexes.json`, cross-UID isolation Test User A vs B vs unlisted (`11/11` unit + `1/1` live Emulator). [API_SPECIFICATION.md](API_SPECIFICATION.md) | **DONE (Emulator-ready) · Live Hosted BLOCKED** |
| P03-03 / F05,U03 | Dexie UID-scoped (`DeutschQuest_User_<uid>` tách `DeutschQuest_Public`), atomic local write + immutable outbox, multi-tab leader lock, retry backoff+jitter giữ nguyên `operationId` (`DuplicateReplay`), bounded cursor pull + tombstones, conflict review UI, safe logout giữ pending outbox, Service Worker `NetworkOnly` cho `/api/**`. [syncEngine.ts](../frontend/src/lib/syncEngine.ts) | **DONE · PASS** |
| P03-04 / F06,F07 | Retention 180 ngày (ứng viên compaction, chặn khi thiếu device ACK hoặc offline >180 ngày, không TTL/cron trả phí/auto-delete), `410 Gone` stale epoch/expired receipt + checkpoint rebase, backup JSON SHA-256 tải về máy, restore dry-run (`0` ghi DB) + confirmed restore chống cross-UID. [DATA_RETENTION.md](DATA_RETENTION.md) | **DONE · PASS** |
| P03-05 / F03,F06 | Vertical slice Settings & User Profile thật lưu qua API → Firestore Emulator (RHF+Zod, theme Light/Dark/System, curriculum contract `editionVerified: false`, sync/pending/conflict/backup/restore/logout UI, 13 ảnh Playwright Desktop/Mobile Light/Dark). [SettingsPage.tsx](../frontend/src/features/settings/SettingsPage.tsx) · [SCREENSHOT_INDEX.md](../reports/ui-phase3/SCREENSHOT_INDEX.md) | **DONE (Emulator-ready) · PASS** |

[Chi tiết Phase 3](prompt-kit/phases/PHASE_03.md). **Gate 3 đã đóng (`DONE & VERIFIED · Emulator-ready`, commit `d0cf7f1`).**

## Phase 4 · Offline Dictionary, 3-Layer Search & Pack Lifecycle (DONE & VERIFIED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P04-01 / D03 | Nạp 2 gói thật `v0.1.0-alpha` vào `DeutschQuest_Public` (v2), kiểm SHA-256/kích thước/exact count, progress/cancel/retry, kích hoạt nguyên tử & rollback giữ nguyên bản cũ khi shard hỏng. [dictionaryPackLoader.ts](../frontend/src/lib/dictionaryPackLoader.ts) | **DONE & VERIFIED** |
| P04-02 / D04,D05 | Tra cứu 3 tầng (Cá nhân > Core > Extended), DE-VI / VI-DE / DE-EN, NFC, chuyển tự `ae/oe/ue/ss` thứ cấp, `formIndex` (4.666 khóa), `viReverseIndex` (1.765 khóa), bounded fuzzy, dán nhãn thiếu nghĩa Việt trung thực. [dictionarySearch.ts](../frontend/src/lib/dictionarySearch.ts) | **DONE & VERIFIED** |
| P04-03 / D05,D06 | Nâng cấp [DictionaryPage.tsx](../frontend/src/features/dictionary/DictionaryPage.tsx) & [QuickLookupDrawer.tsx](../frontend/src/components/dictionary/QuickLookupDrawer.tsx) (dùng chung trong `TranslationPage.tsx`), Personal Overlay lưu vào `DeutschQuest_User_<uid>.customWords` + `outbox`, hiện attribution `CC BY-SA 4.0 / CC BY 2.0 FR`, ví dụ Tatoeba, TTS fallback IPA. | **DONE & VERIFIED** |
| P04-04 / D03..D06 | Vitest `18/18 PASS` (gồm rollback shard hỏng & UID isolation), Playwright `6/6 PASS` khi offline hoàn toàn, benchmark ấm **`p50=31.7ms`, `p95=69.8ms` (`< 200ms`)**, 4 ảnh thật Desktop/Mobile Light/Dark. [benchmark.json](../reports/ui-phase4/benchmark.json) | **DONE & VERIFIED** |

## Phase 5 · Vocabulary, FSRS-5 Smart Review & Learning Core (DONE & VERIFIED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P05-01 / V01 | Dexie `UserOfflineDatabase` v3 (`decks`, `vocabItems`, `reviewCards`, `learningEvents`, `studySessions`), đồng bộ tự động từ `customWords`, CRUD từ/yêu thích/lọc, CSV/JSON import preview khử trùng & export CSV. [offlineDb.ts](../frontend/src/lib/offlineDb.ts) · [FlashcardPage.tsx](../frontend/src/features/flashcards/FlashcardPage.tsx) | **DONE & VERIFIED** |
| P05-02 / V02 | 7 chế độ luyện từ (`Flashcard`, `McqDeToVi`, `Article`, `Plural`, `Spelling`, `AuxiliaryHabenSein`, `PartizipII`), bàn phím umlaut `ä ö ü ß`, vô hiệu hóa trung thực chế độ thiếu trường dữ liệu. [FlashcardPage.tsx](../frontend/src/features/flashcards/FlashcardPage.tsx) | **DONE & VERIFIED** |
| P05-03 / V03 | FSRS-5 Reference (`fsrs-5-ref-v1`, 19 tham số) đối xứng C#↔TS, tách riêng 7 kỹ năng, `ReplayCanonical` bất biến thứ tự UTC & an toàn DST. [FsrsScheduler.cs](../backend/DeutschQuest.Domain/Learning/FsrsScheduler.cs) · [fsrsClient.ts](../frontend/src/lib/fsrsClient.ts) | **DONE & VERIFIED** |
| P05-04 / V04 | `ExerciseGenerator` xác định (`exgen-v1.0.0`, 0 AI) đối xứng C#↔TS, chặn `Imported`/`Draft`, bỏ dạng bài thiếu hình thái, loại đồng nghĩa khỏi distractor MCQ. [ExerciseGenerator.cs](../backend/DeutschQuest.Domain/Learning/ExerciseGenerator.cs) · [exerciseGenerator.ts](../frontend/src/lib/exerciseGenerator.ts) | **DONE & VERIFIED** |
| P05-05 / V05 | Hợp đồng sự kiện học idempotent (`eventId`), 3 API `/api/v1/learning/*`, `/result` bền vững qua reload, `/dashboard` đọc dữ liệu FSRS & chứng cứ kỹ năng thật (`15/15` BE + `21/21` FE Vitest + `4/4` Playwright E2E). [LearningAndFsrsTests.cs](../backend/DeutschQuest.Tests/LearningAndFsrsTests.cs) · [run-phase5-e2e.mjs](../frontend/e2e/run-phase5-e2e.mjs) | **DONE & VERIFIED** |

## Phase 6 · Grammar Library, Personal Notebook, Curriculum & Content Manager (DONE & VERIFIED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P06-01 / G01 | `SafeMarkdown` (zero `dangerouslySetInnerHTML`, hỗ trợ bảng, chặn XSS) + `GrammarPage` tìm/lọc `A1–B2`/Kasus/đánh dấu & lưu tiến độ/bookmark vào Dexie v4. [GrammarPage.tsx](../frontend/src/features/grammar/GrammarPage.tsx) · [safeMarkdown.tsx](../frontend/src/lib/safeMarkdown.tsx) | **DONE & VERIFIED** |
| P06-02 / G02 | `ContentManagerPage` + `ContentWorkflowService` (C#↔TS): CRUD Draft, live preview an toàn, `Draft→Reviewed→Published` tạo snapshot bất biến SHA-256, sửa sau xuất bản tạo Draft mới không sửa snapshot cũ, nhập/xuất JSON báo lỗi từng dòng. [ContentManagerPage.tsx](../frontend/src/features/content/ContentManagerPage.tsx) | **DONE & VERIFIED** |
| P06-03 / C01,C02 | Mô hình `Textbook→Edition→Level→Volume→Kapitel` dùng ISBN Klett xác minh (`A1.1–B1.2`) + B2 độc lập, nhãn `unverified`/`user-defined` trung thực, đổi giáo trình bảo toàn 100% lịch sử FSRS. [curriculumCatalog.ts](../frontend/src/lib/curriculumCatalog.ts) | **DONE & VERIFIED** |
| P06-04 / N01 | `NotebookPage` (`/notebook`): ghi chú ngày/Kapitel/thẻ, bảng Markdown an toàn, ví dụ giáo viên, chuyển 1-click sang thẻ Flashcard cá nhân vào Dexie `vocabItems`, nhập/xuất JSON. [NotebookPage.tsx](../frontend/src/features/notebook/NotebookPage.tsx) | **DONE & VERIFIED** |
| P06-05 / G01..N01 | Kiểm chứng tổng hợp: Backend `17/17 PASS`, Frontend Vitest `24/24 PASS`, Playwright Phase 6 `4/4 PASS` + 4 ảnh thật tại [SCREENSHOT_INDEX.md](../reports/ui-phase6/SCREENSHOT_INDEX.md). | **DONE & VERIFIED** |

## Phase 7A · Translation Engine, Mistake Book & Mandatory Gemini Free Tier (Software-ready DONE · Live Gemini BLOCKED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P07A-01 / T01,T02 | Chấm dịch 2 chiều xác định (`VI↔DE`), personal variants, diff từng từ, phân biệt `Correct` / `NeedsReview` (`score: null`) / `Incorrect`, bảo toàn NFC/umlaut/chữ hoa Đức. [TranslationModels.cs](../backend/DeutschQuest.Domain/Translation/TranslationModels.cs) · [translationEngine.ts](../frontend/src/lib/translationEngine.ts) | **DONE & VERIFIED** |
| P07A-02 / A01,A02 | Mandatory real `GeminiProvider` (header `x-goog-api-key`), `AiQuotaService` atomic reservation + circuit breaker, `AiResultCache` UID-scoped, `AiResponseValidator` (0..100, grammar allowlist, PII redact). [GeminiProvider.cs](../backend/DeutschQuest.Infrastructure/AI/GeminiProvider.cs) · [TranslationAiServices.cs](../backend/DeutschQuest.Application/Services/TranslationAiServices.cs) | **DONE & VERIFIED (Software-ready)** |
| P07A-03 / A03,A04 | Nâng cấp `/translation` đổi hướng `VI↔DE`, lưu phương án cá nhân, AI Advisory consent + internal quota/fallback UX (`P7A-E2E-01`, `P7A-E2E-02`). [TranslationPage.tsx](../frontend/src/features/translation/TranslationPage.tsx) | **DONE & VERIFIED** |
| P07A-04 / M01 | Sổ lỗi sai `/mistakes` đủ 10 nhóm lỗi (`ARTICLE`..`MISSING_WORD`), lọc trạng thái/hướng/nhóm, link ngữ pháp, luyện lại & tự đánh dấu khắc phục (`P7A-E2E-03`). [MistakeBookPage.tsx](../frontend/src/features/mistakes/MistakeBookPage.tsx) | **DONE & VERIFIED** |
| P07A-05 / A07 | Smoke test gọi Gemini Free Tier thật hai chiều có consent. | **BLOCKED (chưa có `GEMINI_API_KEY`; 0 VND)** |

## Phase 7B · AI Learning Assistant (10 Intents) & Sentence Analyzer (Software-ready DONE · Live Gemini BLOCKED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P07B-01..02 / A05 | Trợ lý AI 10 intents (`ExplainWord`..`VietnameseQa`), ngữ cảnh tối thiểu, redact PII, lọc `grammarRefs`, bản nháp `IsDraftOnly=true`, API `/api/v1/ai/assistant` tái sử dụng `GeminiProvider`/quota/cache. [AiAssistantService.cs](../backend/DeutschQuest.Application/Services/AiAssistantService.cs) | **DONE & VERIFIED (Software-ready)** |
| P07B-03 / A06 | Sentence Analyzer (`POST /api/v1/ai/analyze-sentence` + `/ai-studio`): `SentenceSpanValidator` chặn overlap/offset sai trên câu umlaut, câu mẫu chuẩn `Gestern habe ich meinem Freund ein Buch geschenkt.`, lưu sang `/notebook` & chuyển bản nháp Flashcard. [AiAssistantPage.tsx](../frontend/src/features/ai/AiAssistantPage.tsx) · [sentenceAnalyzer.ts](../frontend/src/lib/sentenceAnalyzer.ts) | **DONE & VERIFIED** |
| P07B-04 / A05,A06 | Kiểm chứng Backend `24/24 PASS`, Frontend Vitest `28/28 PASS`, Playwright Phase 7B `2/2 PASS` + 2 ảnh thật tại [SCREENSHOT_INDEX.md](../reports/ui-phase7b/SCREENSHOT_INDEX.md). | **DONE & VERIFIED** |
| P07B-05 / A07 | Live Gemini smoke cho Assistant & Sentence Analyzer. | **BLOCKED (chưa có `GEMINI_API_KEY`; 0 VND)** |

## Phase 8 · Analytics, Recommendations, Custom Session, Live Map & Gamification (DONE & VERIFIED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P08-01 / L01,L02 | `MasteryEngine` & `WeaknessDetection` (C#↔TS): yêu cầu `>= 3` chứng cứ xác nhận, tách `Apfel` `Article` khỏi `Meaning`, Unknown không bị gắn Weak. [LearningAnalyticsModels.cs](../backend/DeutschQuest.Domain/Analytics/LearningAnalyticsModels.cs) · [learningAnalytics.ts](../frontend/src/lib/learningAnalytics.ts) | **DONE & VERIFIED** |
| P08-02 / L03,L04 | `RecommendationEngine` chuẩn hóa trọng số `35/30/20/15` cấu hình được, Cold Start an toàn, 0 AI + `DailyLearningPlan` trên Dashboard. [DashboardPage.tsx](../frontend/src/features/dashboard/DashboardPage.tsx) | **DONE & VERIFIED** |
| P08-03 / L06,L07 | `DashboardPage` & `LearningMapPage` nối tiến độ thật từ Dexie v6, chọn chặng tự do 0 khóa ép buộc (`P8-E2E-03`). [LearningMapPage.tsx](../frontend/src/features/map/LearningMapPage.tsx) | **DONE & VERIFIED** |
| P08-04 / L08 | `GamificationLedger` + `/rewards` (XP idempotent, Streak Freeze, Münzen ảo, cửa hàng trang phục Cáo Fritz mua nguyên tử chặn số dư âm, `P8-E2E-02`). [RewardsPage.tsx](../frontend/src/features/rewards/RewardsPage.tsx) | **DONE & VERIFIED** |
| P08-05 / L05 | Custom Study Session lưu Dexie v6 tạm dừng/tiếp tục bền vững qua reload (`P8-E2E-01`), tổng kiểm chứng Backend `27/27`, Vitest `30/30`, Playwright `3/3`. [SCREENSHOT_INDEX.md](../reports/ui-phase8/SCREENSHOT_INDEX.md) | **DONE & VERIFIED** |

## Phase 8.5 · Real A1 Content Bank Production & Automated QA (Automated QA PASS · Owner Spot-check Pending)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P085-01..04 / Q01,Q02 | Biên soạn nguyên bản **300 từ A1** (**60 động từ**, 184 danh từ, 56 tính từ/khác; **15 chủ đề**), **15 bài ngữ pháp / 150 bài tập**, **300 câu dịch 2 chiều** (150 VI→DE + 150 DE→VI); QA tự động `0` lỗi, SHA-256 manifest, tích hợp trực tiếp `/flashcards`, `/grammar`, `/translation` (`P85-E2E-01..03` PASS). [a1-bank-qa-report.md](../reports/content/a1-bank-qa-report.md) | **DONE (Automated QA PASS)** |
| P085-05 / Q01 | Xác nhận rà soát song ngữ thủ công của chủ dự án cho cổng phát hành Production chính thức. | **PENDING OWNER SPOT-CHECK** |

## Phase 9 · Hardening, Full Regression & Deployment Readiness (Software & Local/Tailscale PASS · Cloud Live BLOCKED)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P09-01..04 / Q03 | Tổng kiểm thử `.NET 10` `42/42`, Vitest `30/30`, Playwright `25/25` (Phases 4→8.5), Docker non-root `$PORT` smoke PASS, `0` NuGet/npm prod vulnerabilities, `HYGIENE_CLEAN`, chi phí `0 VND`. [PHASE_09_RELEASE_AUDIT.md](../reports/release/PHASE_09_RELEASE_AUDIT.md) | **DONE & VERIFIED** |
| P09-05 / Q03 | Chuẩn bị Cloudflare Pages (`_redirects`, `_headers`), Render Free (`render.yaml`), runbook Local/Tailscale & rollback; Cloud Deploy & Live Gemini/Firebase smoke giữ trung thực `BLOCKED`. [DEPLOYMENT.md](DEPLOYMENT.md) | **PREPARED (Local PASS · Cloud BLOCKED)** |
