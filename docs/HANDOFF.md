# Bàn giao hoàn thiện toàn bộ — Phases 0 → 11 (Local Single-User Ready) · 19/12/2026

## 1. Kết luận tổng thể (Phases 0 → 11)
- **Software-ready & Full Local Single-User Ready (Không cần đăng nhập):** **`DONE & VERIFIED`** (`0 VND`).
  - **Chế độ Local mặc định (`VITE_REQUIRE_AUTH !== 'true'`):** Mở app học ngay mọi tính năng (kể cả `/settings` & sao lưu JSON 1 chạm), lưu toàn bộ tiến độ bền vững trên IndexedDB trình duyệt (`guest-local`).
  - **Backend `.NET 10`:** **42/42** xUnit PASS (`15` DataProcessor + `27` API), `0` warnings, `0` vulnerable NuGet, Docker non-root `$PORT` smoke PASS.
  - **Frontend React 19 + Vite PWA + Dexie v6:** **30/30** Vitest PASS, **28/28** Playwright E2E PASS (Phases 4 → 11 & Local No-Login), `0` prod npm vulnerabilities, warm offline search `p95=80.1ms`.
  - **Real A1 Content Bank (`a1-bank-v1.0.0`):** **300 từ A1** (60 động từ, 15 chủ đề), **15 bài ngữ pháp / 150 bài tập**, **300 câu dịch 2 chiều** (`0` lỗi QA tự động).
  - **Phase 10 (`/studio`) & Phase 11 (`/exam`):** Luyện Nghe/Chép chính tả, Luyện Viết, Hồ sơ & Phỏng vấn Ausbildung, Kiểm tra trình độ A1–B2 & Thi thử Goethe/TELC/ÖSD hoạt động hoàn chỉnh 100% offline.

## 2. Danh sách Key cần bổ sung (Tùy chọn)
- **Học toàn bộ ứng dụng Local / Offline (tất cả 15 màn hình):** **Không cần bất kỳ key nào (0 key, 0 VND).**
- **Bật tính năng AI chấm dịch nâng cao & Trợ lý AI live (`/translation`, `/ai-studio`):** Chỉ cần **1 key miễn phí duy nhất**:
  - `GEMINI_API_KEY` — lấy miễn phí tại `https://aistudio.google.com/apikey` (Google AI Studio Free Tier, không cần thẻ tín dụng).
  - Biến cấu hình backend: `Gemini__ApiKey` (hoặc `GEMINI_API_KEY` trong môi trường chạy backend `.NET`).
- **Firebase Cloud Auth / Firestore:** Không cần thiết ở chế độ Local 1 người dùng hiện tại (`VITE_REQUIRE_AUTH` mặc định tắt).
