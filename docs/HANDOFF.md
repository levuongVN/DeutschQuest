# Bàn giao chốt Phase 5 (Vocabulary, FSRS-5 Smart Review & Learning Core) · 18/12/2026

## 1. Trạng thái các Phase & Readiness Gates
- **Phase 0–2.1:** `DONE & VERIFIED` (UI Owner-Approved).
- **Phase 3 (Gate 3 — Full-stack Emulator-ready):** `DONE & VERIFIED` (commit `d0cf7f1`).
- **Phase 4 (Gate 4 — Offline Dictionary, 3-Layer Search & Pack Lifecycle):** `DONE & VERIFIED` (commit `5aea92a`).
- **Phase 5 (Gate 5 — Vocabulary, FSRS-5 Smart Review & Learning Core):** **`DONE & VERIFIED`**.
  - Backend `.NET 10`: `FsrsScheduler` (`fsrs-5-ref-v1`, 19 tham số, UTC-only, `ReplayCanonical` tách 7 kỹ năng), `ExerciseGenerator` (`exgen-v1.0.0`, 0 AI, chặn `Imported`/`Draft`, lọc đồng nghĩa khỏi distractor MCQ), `LearningApplicationService` và 3 endpoints `/api/v1/learning/events`, `/api/v1/learning/cards`, `/api/v1/learning/exercises/generate`.
  - Frontend Dexie v3 (`UserOfflineDatabase`): `decks`, `vocabItems` (kéo cả từ đã lưu ở Từ điển `customWords`), `reviewCards`, `learningEvents`, `studySessions`; đối xứng 100% `fsrsClient.ts` & `exerciseGenerator.ts`; 7 chế độ học trong `FlashcardPage` + tab Bộ thẻ CRUD & CSV/JSON import preview khử trùng / export; `/result` bền vững qua reload; `/dashboard` đọc dữ liệu FSRS & chứng cứ kỹ năng thật (hiển thị `Chưa đủ chứng cứ` khi `< 3` lượt).
  - Kiểm chứng thực tế: Backend build `0W/0E`, xUnit `15/15 PASS`, Frontend ESLint `0E/0W` + `tsc --noEmit` + Vite PWA build `0W`, Vitest `21/21 PASS`, Playwright Phase 5 E2E `4/4 PASS` + 3 ảnh thật tại [reports/ui-phase5/screenshots/](../reports/ui-phase5/screenshots/).
- **Định hướng triển khai cá nhân:** Chủ dự án xác nhận ưu tiên chạy local / Tailscale (chi phí thực tế `0 VND`, không cần gấp rút Firebase Hosted).
- **Content-ready (Phase 8.5):** `BLOCKED` (`0/300` A1 reviewed; 10 mục alpha vẫn là `Draft`; bộ từ khởi đầu Phase 5 được gắn nhãn trung thực `Personal`).

## 2. Bước tiếp theo đề xuất
- **Phase 6 — Grammar Library, Personal Notebook & Content Manager (`G01`, `G02`, `C01`, `C02`, `N01`):**
  1. Thư viện Ngữ pháp A1–B2 có bài tập xác định lưu tiến độ vào Dexie + Grammar Drawer liên kết.
  2. Sổ tay cá nhân (Personal Notebook) ghi chú theo ngày/chương/thẻ, Markdown an toàn, chuyển nhanh thành bản nháp Flashcard & import/export.
  3. Content Manager cá nhân (CRUD bộ thẻ/ngữ pháp/câu dịch, review workflow, preview & export).
