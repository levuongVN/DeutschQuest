# Bàn giao chốt Phase 8.5 (Real A1 Content Bank — 300 Vocab, 15 Grammar / 150 Exercises, 300 Translations) · 19/12/2026

## 1. Trạng thái tổng thể
- **Phases 0–8 (Software-ready MVP):** `DONE & VERIFIED` (`27/27` BE xUnit, `30/30` FE Vitest, toàn bộ Playwright E2E PASS).
- **Phase 8.5 (Real A1 Content Bank):** **`AUTOMATED QA PASS (Pending Owner Spot-Check)`**.
  - **300 từ vựng A1 duy nhất** (**60 động từ** đủ `haben/sein` + `Partizip II` + Präsens, **184 danh từ** đủ mạo từ & số nhiều, **56 tính từ/trạng từ/cụm từ**) chia đều **15 chủ đề** đời sống & Ausbildung.
  - **15 bài ngữ pháp A1–A2 hoàn chỉnh** kèm **150 bài tập** có đáp án & giải thích tiếng Việt.
  - **300 câu luyện dịch 2 chiều** (**150 VI→DE** + **150 DE→VI**) có gợi ý hình thái & liên kết ngữ pháp.
  - Đã tích hợp sẵn vào `/flashcards`, `/grammar`, `/translation` (`run-phase85-e2e.mjs` **3/3 PASS**).
  - Báo cáo SHA-256 & QA: [reports/content/a1-bank-qa-report.md](../reports/content/a1-bank-qa-report.md).

## 2. Bước tiếp theo đề xuất
- **Phase 9 — Đóng gói vận hành Local / Tailscale & Live Gemini Key (`Q03`):** tạo script chạy 1 lệnh (Frontend PWA + Backend `.NET 10`) để học hằng ngày trên Mac & điện thoại qua Tailscale, kèm hướng dẫn nạp `GEMINI_API_KEY` miễn phí khi cần.
