# Bàn giao chốt Phase 7A (Translation Engine, Mistake Book & Mandatory Gemini Free Tier) · 18/12/2026

## 1. Trạng thái các Phase & Readiness Gates
- **Phase 0–6:** `DONE & VERIFIED` (UI Owner-Approved; Offline Dictionary, FSRS-5, Grammar Library, Personal Notebook & Content Manager).
- **Phase 7A (Gate 7A — Translation Engine, Mistake Book & Mandatory Gemini Free Tier):**
  - **Software-ready:** **`DONE & VERIFIED`**.
    - Chấm dịch 2 chiều xác định `VI ↔ DE` (C#↔TS parity), diff từng từ, bảo toàn NFC/umlaut/chữ hoa danh từ Đức, phương án cá nhân (`personalVariants`), `NeedsReview` (`score: null`).
    - Provider Gemini Free Tier thật (`GeminiProvider.cs` gửi `x-goog-api-key` qua header, `responseMimeType: "application/json"`, không truyền key qua URL), `AiQuotaService` đặt chỗ nguyên tử từng lần thử + circuit breaker, `AiResultCache` tách UID, `AiResponseValidator` kiểm `0..100` / lọc `grammarRefs` / redact PII, fallback an toàn `0 VND` khi offline hoặc chưa có key.
    - Sổ lỗi sai `/mistakes` đủ 10 nhóm lỗi chuẩn (`ARTICLE`..`MISSING_WORD`), lọc trạng thái/hướng/nhóm, link ngữ pháp & luyện lại tự đánh dấu khắc phục.
    - Kiểm chứng thực tế: Backend `21/21` xUnit PASS (`0W/0E`), Frontend Vitest `26/26` PASS, Playwright Phase 7A `3/3` PASS + 2 ảnh thật tại [reports/ui-phase7a/SCREENSHOT_INDEX.md](../reports/ui-phase7a/SCREENSHOT_INDEX.md).
  - **Live Gemini Smoke (`A07` / `P07A-05`):** **`BLOCKED`** (chưa nạp `GEMINI_API_KEY` thật vào môi trường; giữ `0 VND`).
- **Content-ready (Phase 8.5):** `BLOCKED` (`0/300` A1 reviewed).

## 2. Bước tiếp theo đề xuất
- **Phase 7B — AI Learning Assistant (10 Intents) & Sentence Analyzer (`A05`, `A06`)** hoặc nhảy thẳng **Phase 8 — Learning Analytics, Weakness Detection, Daily Plan, Learning Map & Gamification (`L01`..`L08`)** nếu bạn ưu tiên các tính năng học offline 100% trước.
