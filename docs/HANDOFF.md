# Bàn giao chốt Phase 8 (Analytics, Recommendations, Custom Session, Live Map & Gamification) · 19/12/2026

## 1. Trạng thái các Phase & Readiness Gates
- **Phase 0–8 (Toàn bộ tính năng phần mềm MVP — Software-ready):** **`DONE & VERIFIED`**.
  - Phase 0–2.1: Discovery, DataProcessor Alpha Pack (`2.066` từ, `6.081` hình thái, `470` câu Tatoeba) & UI Owner-Approved.
  - Phase 3: Full-stack `.NET 10` API, Firebase Auth/Rules Emulator, Dexie UID-scoped Offline Sync, Retention 180d & Backup/Restore.
  - Phase 4: Offline Dictionary 3 tầng (`p95=69.8ms`), Personal Overlay & QuickLookupDrawer.
  - Phase 5: Vocabulary Decks CRUD, CSV/JSON dedup, FSRS-5 Reference (`fsrs-5-ref-v1`) tách 7 kỹ năng, `ExerciseGenerator` 0 AI & Todaii-style 3D Flip.
  - Phase 6: Grammar Library SafeMarkdown, Personal Notebook (`/notebook`), Curriculum Klett ISBN + B2 độc lập & Content Manager (`/content`).
  - Phase 7A–7B: Chấm dịch 2 chiều `VI↔DE`, Sổ lỗi sai 10 nhóm (`/mistakes`), Mandatory `GeminiProvider` Free Tier + Trợ lý AI 10 Intents & Sentence Analyzer (`/ai-studio`).
  - **Phase 8:** `MasteryEngine`, `WeaknessDetection` (tách `Apfel` `Article` khỏi `Meaning`, `< 3` mẫu không suy diễn), `RecommendationEngine` (`35/30/20/15` cấu hình được, 0 AI), Custom Study Session (Pause/Resume qua reload), Live Learning Map (`/map`) & Gamification / Cửa hàng Cáo Fritz (`/rewards`, 0 tiền thật).
  - Kiểm chứng tổng lực Phase 8: Backend `27/27` xUnit PASS (`0W/0E`), Frontend Vitest `30/30` PASS, Playwright Phase 8 `3/3` PASS + 3 ảnh thật tại [reports/ui-phase8/SCREENSHOT_INDEX.md](../reports/ui-phase8/SCREENSHOT_INDEX.md).
- **2 Cổng tách riêng còn lại (trung thực theo V2):**
  1. **Phase 8.5 — Content-ready (`Q01`):** `BLOCKED` (`0/300` A1 reviewed; cần biên soạn & duyệt bộ dữ liệu học thật A1).
  2. **Live Gemini (`A07`) & Phase 9 Deploy Local/Tailscale:** Live Gemini đang `BLOCKED` chờ nạp `GEMINI_API_KEY` (0 VND); có thể đóng gói script chạy 1 lệnh local + Tailscale ngay khi cần.

## 2. Bước tiếp theo đề xuất
- **Phase 8.5 — Biên soạn & kiểm định kho nội dung học A1 thật** (từ vựng A1 cốt lõi, câu luyện dịch VI↔DE, bài tập ngữ pháp theo chủ đề Ausbildung) và/hoặc **Phase 9 — Đóng gói vận hành Local / Tailscale** (`docker-compose` / 1-click run script + nạp `GEMINI_API_KEY` test live).
