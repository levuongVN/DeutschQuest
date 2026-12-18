# Bàn giao chốt Phase 7B (AI Learning Assistant 10 Intents & Sentence Analyzer) · 18/12/2026

## 1. Trạng thái các Phase & Readiness Gates
- **Phase 0–7A:** `DONE & VERIFIED` (UI Owner-Approved; Offline Dictionary, FSRS-5, Grammar/Notebook/Content Manager, Two-Way Translation, Mistake Book & Gemini Provider).
- **Phase 7B (Gate 7B — AI Learning Assistant & Sentence Analyzer):**
  - **Software-ready:** **`DONE & VERIFIED`**.
    - Trợ lý học tập 10 Intents (`POST /api/v1/ai/assistant`) tái sử dụng `GeminiProvider`, quota nguyên tử, cache UID, ngữ cảnh tối thiểu, redact PII, mọi bản nháp `IsDraftOnly=true`.
    - Sentence Analyzer (`POST /api/v1/ai/analyze-sentence` + `/ai-studio`) kiểm offset UTF-16 không chồng lấn, hỗ trợ chuẩn câu mẫu `Gestern habe ich meinem Freund ein Buch geschenkt.`, nhãn màu kèm chữ, lưu trực tiếp sang `/notebook` và chuyển bản nháp Flashcard.
    - Kiểm chứng thực tế: Backend `24/24` xUnit PASS (`0W/0E`), Frontend Vitest `28/28` PASS, Playwright Phase 7B `2/2` PASS + 2 ảnh thật tại [reports/ui-phase7b/SCREENSHOT_INDEX.md](../reports/ui-phase7b/SCREENSHOT_INDEX.md).
  - **Live Gemini Smoke (`P07A-05` / `P07B-05` / `A07`):** **`BLOCKED`** (chưa nạp `GEMINI_API_KEY`; chủ dự án chọn dùng API key Free Tier thay vì chạy model local trên Mac; chi phí `0 VND`).
- **Content-ready (Phase 8.5):** `BLOCKED` (`0/300` A1 reviewed).

## 2. Bước tiếp theo đề xuất
- **Phase 8 — Learning Analytics, Weakness Detection, Recommendation Engine, Daily Plan, Learning Map & Gamification (`L01`..`L08`):**
  1. `MasteryEngine` & `WeaknessDetection` (chứng cứ xác nhận thực tế, tách lỗi mạo từ vs nghĩa từ, không gắn yếu khi chưa đủ mẫu).
  2. `RecommendationEngine` (trọng số 35/30/20/15 cấu hình được, cold start an toàn, giải thích lý do, 0 AI) & `DailyLearningPlanService`.
  3. Custom Study Session, Learning Map thật (10 chặng Việt Nam → Đức) & Gamification (XP, cấp độ, streak, nhiệm vụ ngày/tuần, Münzen, cửa hàng trang phục cho cáo Fritz, idempotent, 0 tiền thật).
