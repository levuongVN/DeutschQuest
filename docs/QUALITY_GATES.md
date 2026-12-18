# Quality Gates và tiêu chí nghiệm thu

Tài liệu chung cho QUALITY_GATES và ACCEPTANCE_CRITERIA.

## Gate 0 · Discovery (13/12/2026) — PASS
- Repo thật, bootstrap đúng kit, stack giữ nguyên, audit 8 nguồn với SHA-256, 10/10 mục alpha tự biên soạn có bằng chứng ([Phiếu đối chiếu](../reports/data-audit/alpha-tu-gioi-thieu.md)), Free Tier matrix công khai và ADR.

## Gate 1 · DataProcessor & Dictionary Packages (Phase 1.1 · 18/12/2026) — PASS (Tool-ready & Alpha Package-ready)
- Đủ 7 shard/index `.json.gz` + manifest + `LICENSE_NOTICES.md` hợp lệ (`cc-by-sa-wiktionary`, `cc-by-tatoeba`), `verify-pack` PASS, 3 lần chạy độc lập (gồm đảo thứ tự `S7→S3→S2→S1`) cho `0 diff`, `15/15` xUnit PASS (`0 Skipped`). Đã được external review chấp thuận.

## Gate 2 · UI/UX Design System & Interactive Prototype (Phase 2.1 · 18/12/2026) — OWNER-APPROVED
- `P02-01`, `P02-02`, `P02-03` PASS (7 màn hình, 28 ảnh thật Desktop/Mobile Light/Dark, WCAG AA, shadcn/ui).
- `P02-04`: **Chủ dự án chính thức duyệt giao diện ngày 18/12/2026**. Hai lỗi nhỏ còn lại từ Phase 2.1 (vô hiệu hóa kết quả dịch cũ khi sửa đáp án; focus restoration cho Dictionary/Grammar Drawer) đã được sửa và có regression tests PASS ở đầu Phase 3.

## Gate 3 · Full-Stack Foundation, Auth, Firestore Security, Offline Sync, Retention & Settings (Phase 3 · 18/12/2026) — DONE & VERIFIED (Emulator-ready)

| Tiêu chí Phase 3 (`P03-01`..`P03-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| Phase 2.1 micro-fixes + regression tests | **PASS** | RTL `2/2` + Playwright `E2E-08a`, `E2E-08b` PASS (`TranslationPage` hủy kết quả cũ khi sửa; focus trả về đúng nút mở cả Dictionary & Grammar Drawer). |
| `P03-01` Full-stack Foundation (`.NET 10` Modular Monolith + React PWA + Docker + CI 3 jobs) | **PASS** | `dotnet build DeutschQuest.slnx` (`0W/0E`, 7 projects), `0` vulnerable NuGet; `npm audit --omit=dev` `0` vulnerable runtime; `docker build` + smoke test `/health` (`200`) & `/api/v1/me` (`401`) PASS; `ci.yml` đủ 3 job (gồm `firebase-emulator-integration`); `dist/sw.js` `NetworkOnly` cho `/api/**` & Firebase. |
| `P03-02` Firebase Auth, API-only Firestore & Security (`firestore.rules` + UID isolation) | **PASS (Emulator)** · **BLOCKED (Hosted Live Google)** | Backend unit `11/11` PASS; Live Firebase Auth+Firestore Emulator test `1/1` PASS (`FirebaseAdminTokenVerifier`, Firestore Emulator lưu thật, `Count()` aggregation, expired cursor `410`, User A/B cô lập, `firestore.rules` trả `403 PERMISSION_DENIED` cho client trực tiếp). |
| `P03-03` Offline-first Dexie UID-scoped & Sync Engine | **PASS** | Vitest `6/6` (0 warning, gồm multi-tab leader lock `withSyncLeaderLock`) + Playwright `E2E-03`, `E2E-04`, `E2E-06`: ghi atomic outbox, retry mất ACK giữ nguyên `operationId` (`DuplicateReplay`), pull cursor hữu hạn + `410` expired cursor + tombstones, conflict UI không ghi đè âm thầm, đổi User A→B không lộ cache và logout giữ nguyên pending outbox. |
| `P03-04` Retention 180 ngày, Checkpoint `410`, Backup JSON SHA-256 & Restore Dry-run/Confirm | **PASS** | Unit + Live Emulator (`Count()` aggregation tiết kiệm quota Spark) + Playwright `E2E-05` (dry-run `0` writes) & **`E2E-05b` (Confirmed Restore `replace`, `confirmed=true`)**: chặn compaction khi thiết bị thiếu ACK hoặc offline >180 ngày, từ chối stale epoch/expired cursor bằng `410`, backup SHA-256 chống cross-UID. |
| `P03-05` Settings & User Profile vertical slice thật | **PASS (Emulator)** | Playwright `11/11 PASS` (`E2E-01`..`E2E-09` + `E2E-05b`) + 13 ảnh chụp thật Desktop/Mobile Light/Dark tại [SCREENSHOT_INDEX.md](../reports/ui-phase3/SCREENSHOT_INDEX.md); curriculum contract giữ trung thực `editionVerified: false`. |

## Gate 4 · Offline Dictionary, 3-Layer Search & Pack Lifecycle (Phase 4 · 18/12/2026) — DONE & VERIFIED

| Tiêu chí Phase 4 (`P04-01`..`P04-04`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P04-01` Package import, SHA-256/size/count verify, cancel/retry, atomic activation & rollback | **PASS** | [dictionaryPackLoader.ts](../frontend/src/lib/dictionaryPackLoader.ts): xử lý cả raw gzip (kiểm SHA-256) và `Content-Encoding: gzip` (kiểm `uncompressedBytes` + exact `recordCount`), rollback giữ nguyên bản cũ khi shard hỏng (`DictionaryPackAndSearch.test.tsx`). |
| `P04-02` 3-layer search (Personal > Core > Extended), NFC, umlaut translit, form & VI-DE reverse | **PASS** | [dictionarySearch.ts](../frontend/src/lib/dictionarySearch.ts): `Maße` vs `Masse` chuẩn NFC, chuyển tự `ae/oe/ue/ss` thứ cấp, tra form `4.666` khóa, đảo Việt–Đức `1.765` khóa, bounded fuzzy, dán nhãn trung thực khi thiếu nghĩa Việt. |
| `P04-03` Dictionary UI, Shared `QuickLookupDrawer` & Personal Overlay | **PASS** | [DictionaryPage.tsx](../frontend/src/features/dictionary/DictionaryPage.tsx), [QuickLookupDrawer.tsx](../frontend/src/components/dictionary/QuickLookupDrawer.tsx), [TranslationPage.tsx](../frontend/src/features/translation/TranslationPage.tsx): ghi đè cá nhân lưu vào `DeutschQuest_User_<uid>.customWords` + `outbox`, không sửa gói gốc, hiện attribution `CC BY-SA 4.0 / CC BY 2.0 FR`, TTS fallback IPA. |
| `P04-04` Offline QA & Warm Search Latency Benchmark (`p95 < 200ms`) | **PASS** | Vitest `18/18 PASS`; Playwright `6/6 PASS` (`setOffline(true)`), **warm `p50=31.7ms`, `p95=69.8ms`, `max=72.2ms`** (`n=25`). [benchmark.json](../reports/ui-phase4/benchmark.json) · [SCREENSHOT_INDEX.md](../reports/ui-phase4/SCREENSHOT_INDEX.md). |

## Gate 5 · Vocabulary, FSRS-5 Smart Review & Learning Core (Phase 5 · 18/12/2026) — DONE & VERIFIED

| Tiêu chí Phase 5 (`P05-01`..`P05-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P05-01` Personal Decks CRUD, Dictionary sync & CSV/JSON Import Preview Dedup/Export | **PASS** | [offlineDb.ts](../frontend/src/lib/offlineDb.ts) (v3), [FlashcardPage.tsx](../frontend/src/features/flashcards/FlashcardPage.tsx), [exerciseGenerator.ts](../frontend/src/lib/exerciseGenerator.ts): CRUD bộ thẻ & từ cá nhân, kéo tự động từ `customWords`, CSV/JSON import preview khử trùng (`P5-E2E-01`: `Hợp lệ mới: 1 · Trùng lặp bỏ qua: 1 · Lỗi: 0`), xuất CSV. |
| `P05-02` 7 chế độ luyện tập từ vựng & vô hiệu hóa trung thực khi thiếu dữ liệu | **PASS** | [FlashcardPage.tsx](../frontend/src/features/flashcards/FlashcardPage.tsx): `Flashcard`, `McqDeToVi`, `Article`, `Plural`, `Spelling`, `AuxiliaryHabenSein`, `PartizipII`; vô hiệu hóa chế độ 0 câu hợp lệ, bàn phím umlaut `ä ö ü ß`, `P5-E2E-04` xác minh chấm & ghi nhận kỹ năng `Article` riêng biệt. |
| `P05-03` FSRS-5 Reference (`fsrs-5-ref-v1`) tách 7 kỹ năng & Canonical Replay UTC | **PASS** | [FsrsScheduler.cs](../backend/DeutschQuest.Domain/Learning/FsrsScheduler.cs) ↔ [fsrsClient.ts](../frontend/src/lib/fsrsClient.ts): golden vectors đối xứng 100%, `ReplayCanonical` bất biến thứ tự & an toàn DST (`LearningAndFsrsTests.cs` + `VocabularyAndFsrs.test.tsx`). |
| `P05-04` Deterministic `ExerciseGenerator` (`exgen-v1.0.0`, 0 AI) | **PASS** | [ExerciseGenerator.cs](../backend/DeutschQuest.Domain/Learning/ExerciseGenerator.cs) ↔ [exerciseGenerator.ts](../frontend/src/lib/exerciseGenerator.ts): từ chối `Imported`/`Draft`, không bịa hình thái thiếu, loại đồng nghĩa/biến thể khỏi distractor MCQ, seed xác định. |
| `P05-05` Idempotent Learning Event Contract, API `/api/v1/learning/*` & Dashboard/Result bền vững | **PASS** | [LearningApplicationService.cs](../backend/DeutschQuest.Application/Services/LearningApplicationService.cs), [LessonResultPage.tsx](../frontend/src/features/result/LessonResultPage.tsx), [DashboardPage.tsx](../frontend/src/features/dashboard/DashboardPage.tsx): backend `15/15 PASS`, Vitest `21/21 PASS`, Playwright `4/4 PASS` (`P5-E2E-02` giữ `/result` qua reload, `P5-E2E-03` Dashboard đọc thật `56 XP (1 phiên)`, `4/9 từ` & nhãn `Chưa đủ chứng cứ` khi `< 3` lượt). |

## Gate 6 · Grammar Library, Personal Notebook, Curriculum & Content Manager (Phase 6 · 18/12/2026) — DONE & VERIFIED

| Tiêu chí Phase 6 (`P06-01`..`P06-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P06-01` Grammar Library tìm/lọc, Safe Markdown & tiến độ/bookmark bền vững | **PASS** | [GrammarPage.tsx](../frontend/src/features/grammar/GrammarPage.tsx), [safeMarkdown.tsx](../frontend/src/lib/safeMarkdown.tsx): lọc theo trình độ `A1–B2`, cách (`Kasus`), tìm kiếm, đánh dấu bài & lưu kết quả bài tập gắn `publishedVersion` bền vững qua reload (`P6-E2E-02`). |
| `P06-02` Content Manager CRUD, Review Workflow & Immutable Published Snapshots | **PASS** | [ContentManagerPage.tsx](../frontend/src/features/content/ContentManagerPage.tsx), [ContentWorkflowService.cs](../backend/DeutschQuest.Domain/Content/ContentWorkflowService.cs): chặn XSS (`<script>`, `javascript:`, `onerror`, `<iframe>`), tự hạ về `Draft` khi sửa bài đã duyệt/xuất bản mà không sửa snapshot `v1` bất biến, nhập JSON báo lỗi từng dòng (`P6-E2E-01`). |
| `P06-03` Curriculum Hierarchy (Klett *Netzwerk neu* ISBN & B2 độc lập) | **PASS** | [curriculumCatalog.ts](../frontend/src/lib/curriculumCatalog.ts), [ContentApplicationService.cs](../backend/DeutschQuest.Application/Services/ContentApplicationService.cs): chỉ dùng ISBN xác minh danh mục, nhãn `unverified` / `user-defined` trung thực không bịa tên chương, đổi giáo trình bảo toàn 100% lịch sử FSRS (`P6-E2E-04`). |
| `P06-04` Personal Notebook Safe Markdown & Note → Flashcard Draft | **PASS** | [NotebookPage.tsx](../frontend/src/features/notebook/NotebookPage.tsx), [contentService.ts](../frontend/src/lib/contentService.ts): ghi chú theo ngày/Kapitel/thẻ, bảng Markdown an toàn, chuyển 1-click sang thẻ Flashcard cá nhân vào Dexie `vocabItems` (`P6-E2E-03`). |
| `P06-05` Kiểm chứng tổng hợp Backend + Vitest + Playwright | **PASS** | Backend `17/17 PASS` (`0W/0E`), Frontend Vitest `24/24 PASS`, Playwright Phase 6 `4/4 PASS` + 4 ảnh thật tại [SCREENSHOT_INDEX.md](../reports/ui-phase6/SCREENSHOT_INDEX.md). |

## Gate 7A · Translation Engine, Mistake Book & Mandatory Gemini Free Tier (Phase 7A · 18/12/2026) — DONE & VERIFIED (Software-ready; Live Gemini BLOCKED)

| Tiêu chí Phase 7A (`P07A-01`..`P07A-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P07A-01` Bộ chấm dịch xác định 2 chiều (`VI↔DE`), personal variants & `NeedsReview` | **PASS** | [TranslationModels.cs](../backend/DeutschQuest.Domain/Translation/TranslationModels.cs) ↔ [translationEngine.ts](../frontend/src/lib/translationEngine.ts): không phạt phương án hợp lệ, bảo toàn NFC/umlaut/chữ hoa Đức (`CAPITALIZATION`), diff từng từ, câu chưa chắc trả `NeedsReview` (`score: null`). |
| `P07A-02` Mandatory Real `GeminiProvider`, Quota nguyên tử, Cache UID, Circuit Breaker & Privacy | **PASS (Software-ready)** | [GeminiProvider.cs](../backend/DeutschQuest.Infrastructure/AI/GeminiProvider.cs), [AiModels.cs](../backend/DeutschQuest.Domain/AI/AiModels.cs), [TranslationAiServices.cs](../backend/DeutschQuest.Application/Services/TranslationAiServices.cs): key gửi qua header `x-goog-api-key` (không vào URL), redact email/SĐT, kiểm `score 0..100` & allowlist `grammarRefs`, đặt quota từng lần thử, fail-closed trên `429`/`403`/timeout/JSON lỗi. |
| `P07A-03` Giao diện Luyện dịch 2 chiều, Consent & Internal Quota/Fallback UX | **PASS** | [TranslationPage.tsx](../frontend/src/features/translation/TranslationPage.tsx): chuyển hướng `VI↔DE`, lưu biến thể cá nhân, checkbox consent tường minh, fallback an toàn sang chấm xác định `0 VND` (`P7A-E2E-01`, `P7A-E2E-02`). |
| `P07A-04` Sổ lỗi sai (Mistake Book — 10 nhóm lỗi chuẩn) | **PASS** | [MistakeBookPage.tsx](../frontend/src/features/mistakes/MistakeBookPage.tsx) & `/api/v1/mistakes`: đủ 10 nhóm (`ARTICLE`..`MISSING_WORD`), lọc trạng thái/hướng/nhóm, liên kết ngữ pháp `/grammar?id=...`, luyện lại & tự đánh dấu khắc phục (`P7A-E2E-03`). |
| `P07A-05` Live Gemini Free Tier Smoke Test (`A07`) | **BLOCKED** | Chưa có `GEMINI_API_KEY` thật; tuyệt đối không đánh dấu Live Integration-ready từ test double. Chi phí thực tế: `0 VND`. |

## Gate 7B · AI Learning Assistant (10 Intents) & Sentence Analyzer (Phase 7B · 18/12/2026) — DONE & VERIFIED (Software-ready; Live Gemini BLOCKED)

| Tiêu chí Phase 7B (`P07B-01`..`P07B-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P07B-01`..`P07B-02` Trợ lý học tập 10 Intents, Minimal Context & Draft-only | **PASS (Software-ready)** | [AssistantModels.cs](../backend/DeutschQuest.Domain/AI/AssistantModels.cs), [AiAssistantService.cs](../backend/DeutschQuest.Application/Services/AiAssistantService.cs): đủ 10 intents, chỉ gửi ngữ cảnh tối thiểu, redact PII, lọc `grammarRefs`, mọi bản nháp gắn `IsDraftOnly=true` (`P7B-E2E-01`). |
| `P07B-03` Sentence Analyzer Spans, Umlaut Offset Validation, Grammar Links & Notebook | **PASS** | `SentenceSpanValidator` chặn overlap/out-of-bounds trên câu có umlaut; phân tích chuẩn câu `Gestern habe ich meinem Freund ein Buch geschenkt.`; lưu vào `/notebook` & chuyển bản nháp Flashcard (`P7B-E2E-02`). |
| `P07B-04` Kiểm chứng Backend + Vitest + Playwright | **PASS** | Backend `24/24 PASS`, Frontend Vitest `28/28 PASS`, Playwright Phase 7B `2/2 PASS` + 2 ảnh thật tại [SCREENSHOT_INDEX.md](../reports/ui-phase7b/SCREENSHOT_INDEX.md). |
| `P07B-05` Live Gemini Smoke (`A07`) | **BLOCKED** | Chưa nạp `GEMINI_API_KEY` thật; chi phí `0 VND`. |

## Gate 8 · Analytics, Recommendations, Custom Session, Live Map & Gamification (Phase 8 · 19/12/2026) — DONE & VERIFIED

| Tiêu chí Phase 8 (`P08-01`..`P08-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P08-01` `MasteryEngine` & `WeaknessDetection` tách kỹ năng & độ tin cậy | **PASS** | [LearningAnalyticsModels.cs](../backend/DeutschQuest.Domain/Analytics/LearningAnalyticsModels.cs) ↔ [learningAnalytics.ts](../frontend/src/lib/learningAnalytics.ts): `< 3` mẫu trả `InsufficientEvidence` (không suy diễn thành thạo/yếu), tách `Apfel` `Article` khỏi `Meaning`, không dùng AI đơn lẻ nâng mastery. |
| `P08-02` `RecommendationEngine` (35/30/20/15 cấu hình được, 0 AI) & Daily Plan | **PASS** | Chuẩn hóa trọng số động, hỗ trợ Cold Start theo Kapitel đang học, giải thích lý do rõ ràng, nút chuyển preset trên [DashboardPage.tsx](../frontend/src/features/dashboard/DashboardPage.tsx). |
| `P08-03` Dashboard & Learning Map nối dữ liệu Dexie thật | **PASS** | [DashboardPage.tsx](../frontend/src/features/dashboard/DashboardPage.tsx), [LearningMapPage.tsx](../frontend/src/features/map/LearningMapPage.tsx): hiển thị `Tiến độ thật` từ Dexie, chọn chặng tự do (0 khóa ép buộc), gắn nhãn trung thực B2+. |
| `P08-04` Gamification Ledger (XP/Streak/Freeze/Münzen/Fritz Shop) | **PASS** | [RewardsPage.tsx](../frontend/src/features/rewards/RewardsPage.tsx) & `/api/v1/gamification/*`: XP idempotent, Streak Freeze bảo vệ chuỗi khi lỡ 1 ngày, mua đồ nguyên tử chặn số dư âm (`P8-E2E-02`), 0 tiền thật. |
| `P08-05` Custom Study Session (Pause/Resume bền vững qua reload) & kiểm chứng | **PASS** | Backend `27/27 PASS`, Vitest `30/30 PASS`, Playwright Phase 8 `3/3 PASS` (`P8-E2E-01` giữ trạng thái `Đang tạm dừng` qua reload) + 3 ảnh thật tại [SCREENSHOT_INDEX.md](../reports/ui-phase8/SCREENSHOT_INDEX.md). |

## Gate 8.5 · Real A1 Content Bank & Automated QA (Phase 8.5 · 19/12/2026) — AUTOMATED QA PASS (Pending Owner Spot-Check)

| Tiêu chí Phase 8.5 (`Q01`, `Q02`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| 300 từ A1 (60 động từ, 15 chủ đề), 15 bài ngữ pháp / 150 bài tập, 300 câu dịch 2 chiều | **PASS (Automated QA)** | `node scripts/build-and-qa-a1-bank.mjs` (`0` lỗi trùng lặp/link gãy/thiếu mạo từ/XSS) + `manifest.json` SHA-256 + `run-phase85-e2e.mjs` `3/3 PASS`. [a1-bank-qa-report.md](../reports/content/a1-bank-qa-report.md) |
| Duyệt song ngữ thủ công độc lập trước Production | **PENDING OWNER SPOT-CHECK** | Không giả lập xác nhận người duyệt thứ 3; sẵn sàng học cá nhân ngay dưới nhãn `Original-DeutschQuest`. |

## Gate 9 · Hardening, Full Regression & Deployment Prep (Phase 9 · 19/12/2026) — SOFTWARE & LOCAL/TAILSCALE READY (Cloud Live BLOCKED)

| Tiêu chí Phase 9 (`P09-01`..`P09-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| `P09-01` Full Regression, Vulnerability & Security Hygiene Audit | **PASS** | `.NET 10` `42/42` xUnit PASS (`15` DataProcessor + `27` API, `0W/0E`), `0` vulnerable NuGet, `0` prod npm vulnerabilities, `HYGIENE_CLEAN`, Docker non-root `$PORT` smoke PASS (`health=200`, `me=401`, `openapi=200`). |
| `P09-02` Frontend Build, Vitest & Consolidated E2E (Phases 4→8.5) | **PASS** | ESLint `0E/0W`, `tsc --noEmit` `0E`, Vite PWA build (`27` entries, `1484 KiB`), Vitest `30/30 PASS`, Playwright `25/25 PASS` (Phases 4→8.5, offline search `p95=80.1ms < 200ms`). |
| `P09-03` Content Gate & Matrix Audit | **AUTOMATED QA PASS · OWNER SPOT-CHECK PENDING** | `build-and-qa-a1-bank.mjs` `0` defects (300 vocab/60 verbs/15 topics, 15 grammar/150 exercises, 300 translations). |
| `P09-04` Cost, Retention & Backup/Restore Verification | **PASS** | Chi phí thực tế `0 VND`, mọi tệp gói `< 200 KiB` (`<< 25 MiB` Cloudflare Pages limit), không TTL/scheduler trả phí. |
| `P09-05` Deployment Prep & Live Cloud Verification | **PREPARED (Local/Tailscale PASS · Cloud Live BLOCKED)** | Đã tạo `frontend/public/_redirects`, `_headers`, `render.yaml`, `Dockerfile` dynamic `$PORT` và [PHASE_09_RELEASE_AUDIT.md](../reports/release/PHASE_09_RELEASE_AUDIT.md). Không tự deploy cloud hay bật billing. |

## Tổng hợp 4 Readiness Gates toàn dự án
1. **Tool / Pipeline-ready (Gate 1):** **PASS** (Alpha Package-ready; full corpus expansion tách riêng).
2. **UI-approved (Gate 2 · `P02-04`):** **PASS — OWNER-APPROVED (18/12/2026)**.
3. **Full-stack Emulator-ready & Offline Core (Gates 3–8 Software-ready):** **DONE & VERIFIED (Auth/Sync + Dictionary + FSRS-5 + Grammar/Notebook/Content + Translation/Mistake Book + AI Assistant/Analyzer + Analytics/Recommendations/Map/Gamification)**.
4. **Content-ready (Phase 8.5):** **BLOCKED** (`0/300` A1 reviewed; 10 mục alpha vẫn là `Draft`).
5. **Live Integration / Production-ready (Firebase Hosted + Gemini Live + Phase 9):** **BLOCKED** (chưa có Firebase Hosted project/UID thật, chưa xác minh quota Gemini free và chưa có phê duyệt deploy; chi phí thực tế `0 VND`; chủ dự án ưu tiên chạy local / Tailscale).
