# Bàn giao chốt Phase 6 (Grammar Library, Personal Notebook, Curriculum & Content Manager) · 18/12/2026

## 1. Trạng thái các Phase & Readiness Gates
- **Phase 0–2.1:** `DONE & VERIFIED` (UI Owner-Approved).
- **Phase 3 (Gate 3 — Full-stack Emulator-ready):** `DONE & VERIFIED` (`d0cf7f1`).
- **Phase 4 (Gate 4 — Offline Dictionary, 3-Layer Search & Pack Lifecycle):** `DONE & VERIFIED` (`5aea92a`).
- **Phase 5 (Gate 5 — Vocabulary, FSRS-5 Smart Review & Learning Core):** `DONE & VERIFIED` (`9169868`).
- **Phase 6 (Gate 6 — Grammar Library, Personal Notebook, Curriculum & Content Manager):** **`DONE & VERIFIED`**.
  - Backend `.NET 10`: `ContentWorkflowService`, `ContentApplicationService`, 5 endpoints `/api/v1/content/grammar*` & `/api/v1/content/curriculum*`, bảo đảm snapshot `Published` bất biến và chuyển đổi giáo trình bảo toàn 100% lịch sử FSRS (`17/17` xUnit PASS).
  - Frontend Dexie v4 (`UserOfflineDatabase`): thêm 5 bảng (`grammarLessons`, `grammarPublishedSnapshots`, `grammarProgress`, `notebookEntries`, `curriculumState`); `SafeMarkdown` không dùng `dangerouslySetInnerHTML` chặn XSS; nâng cấp `/grammar` và thêm 2 màn hình mới `/notebook`, `/content` (lazy-loaded).
  - Kiểm chứng thực tế: Backend `17/17 PASS`, Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite PWA build + Vitest `24/24 PASS`, Playwright Phase 6 `4/4 PASS` + 4 ảnh thật tại [reports/ui-phase6/SCREENSHOT_INDEX.md](../reports/ui-phase6/SCREENSHOT_INDEX.md).
- **Định hướng triển khai cá nhân:** Chạy local / Tailscale (`0 VND`, offline-first).
- **Content-ready (Phase 8.5):** `BLOCKED` (`0/300` A1 reviewed; các bài ngữ pháp khởi đầu gắn nhãn trung thực `Original-Personal`).

## 2. Bước tiếp theo đề xuất
- **Phase 7A — Translation Engine, Mistake Book & Mandatory Real Gemini Free Tier Integration (`T01`, `T02`, `M01`, `A01`..`A04`):**
  1. Bộ chấm dịch 2 chiều xác định (`Correct` / `Incorrect` / `NeedsReview`, không phạt phương án hợp lệ, lưu lịch sử & biến thể cá nhân).
  2. Sổ lỗi sai (Mistake Book — 10 nhóm lỗi, lọc, giải thích, liên kết bài ngữ pháp & luyện lại).
  3. Tích hợp thực sự Gemini Free Tier provider ở backend `.NET 10` (schema validation, quota reservation atomic, privacy/consent, circuit breaker, fail-closed; tắt/fallback an toàn khi chưa cấu hình `GEMINI_API_KEY` để giữ 0 VND).
