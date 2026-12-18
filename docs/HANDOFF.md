# Bàn giao chốt Phase 4 (Offline Dictionary, Search & Packs) · 18/12/2026

## 1. Trạng thái các Phase & Readiness Gates
- **Phase 0–2.1:** `DONE & VERIFIED` (UI Owner-Approved).
- **Phase 3 (Gate 3 — Full-stack Emulator-ready):** `DONE & VERIFIED` (commit `d0cf7f1`).
- **Phase 4 (Gate 4 — Offline Dictionary, 3-Layer Search & Pack Lifecycle):** **`DONE & VERIFIED`**.
  - Nạp 2 gói thật `v0.1.0-alpha` (`2.066` mục từ, `6.081` hình thái, `470` câu Tatoeba) vào Dexie `DeutschQuest_Public`, có SHA-256/count verify, cancel/retry, rollback nguyên tử khi shard hỏng.
  - Tra cứu offline 3 tầng (Cá nhân > Core > Extended) DE-VI / VI-DE / DE-EN, chuyển tự umlaut thứ cấp, form index, đảo Việt–Đức, Personal Overlay cô lập theo UID và `QuickLookupDrawer` dùng chung trong `/translation`.
  - Kết quả đo thực tế: Vitest `18/18 PASS`, Playwright offline `6/6 PASS`, **warm search `p50=31.7ms`, `p95=69.8ms` (`< 200ms`)**.
- **Định hướng triển khai cá nhân:** Chủ dự án xác nhận ưu tiên chạy local / Tailscale (không cần tốn phí cloud hay gấp rút Firebase Hosted).
- **Content-ready (Phase 8.5):** `BLOCKED` (`0/300` A1 reviewed; 10 mục alpha vẫn là `Draft`).

## 2. Bước tiếp theo đề xuất
- **Phase 5 — Learning Core & Progress (`P2` / `V01–V05`):** Nối lưu bền vững Dexie + `.NET API` cho Flashcards, FSRS riêng theo kỹ năng, Vocabulary Decks (lấy cả từ đã lưu từ Từ điển Phase 4!), Translation attempts và Lesson Result/Dashboard tiến độ thật.
