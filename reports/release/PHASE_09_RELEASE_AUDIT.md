# PHASE 9 — Release Audit, Hardening & Deployment Readiness Report (19/12/2026)

## 1. Tổng hợp 4 Readiness Gates (Trung thực theo V2)
| Readiness Gate | Trạng thái | Bằng chứng thực tế |
|---|---|---|
| **1. Software-ready (Phases 0–9)** | **PASS (`DONE & VERIFIED`)** | `.NET 10` `42/42` xUnit (`15` DataProcessor + `27` API), Vitest `30/30` (`8` files), Playwright `25/25` (Phases 4→8.5), Docker non-root `$PORT` smoke PASS (`health=200`, `me=401`, `openapi=200`), `0` vulnerable NuGet, `0` prod npm vulnerabilities, `HYGIENE_CLEAN`. |
| **2. UI-approved (Gate 2 · `P02-04`)** | **PASS (`OWNER-APPROVED`)** | Chủ dự án đã duyệt giao diện ngày 18/12/2026; bổ sung hiệu ứng 3D Flip kiểu Todaii (`f31d93b`) và kiểm tra trực quan toàn bộ screenshot Phases 2–8. |
| **3. Content-ready (Phase 8.5 · `Q01`)** | **AUTOMATED QA PASS · PENDING OWNER SPOT-CHECK** | **300 từ A1** (**60 động từ**, 184 danh từ, 56 tính từ/khác; **15 chủ đề**), **15 bài ngữ pháp / 150 bài tập**, **300 câu dịch 2 chiều** (150 VI→DE + 150 DE→VI); `0` lỗi QA tự động, SHA-256 manifest tại [a1-bank-qa-report.md](../content/a1-bank-qa-report.md). Chưa tự nhận duyệt thủ công từ bên thứ ba. |
| **4. Live Cloud Integration (`A07` / Hosted Firebase / Cloud Deploy)** | **BLOCKED (Chủ dự án ưu tiên Local / Tailscale · `0 VND`)** | Chưa tạo Firebase Hosted project, chưa nạp `GEMINI_API_KEY` thật, chưa deploy Cloudflare Pages / Render Free (cấu hình sẵn sàng ở `render.yaml`, `frontend/public/_redirects`, `frontend/public/_headers`). |

## 2. Kết quả kiểm thử hồi quy tổng lực (19/12/2026)
- **Backend & DataProcessor (`.NET 10`):**
  - `dotnet build DeutschQuest.slnx`: **PASS (`0 Warning(s), 0 Error(s)`)**
  - `DeutschQuest.DataProcessor.Tests`: **15/15 PASS**
  - `DeutschQuest.Tests` (`Category!=Emulator`): **27/27 PASS**
  - `dotnet list DeutschQuest.slnx package --vulnerable --include-transitive`: **0 vulnerable packages**
- **Docker Container (`backend/Dockerfile`):**
  - Non-root `$APP_UID`, hỗ trợ `$PORT` động (`PORT=8099`): **PASS** (`GET /health -> 200`, `GET /api/v1/me -> 401`, `GET /openapi/v1.json -> 200`).
- **Frontend & PWA:**
  - `npm audit --omit=dev`: **0 production vulnerabilities**
  - `npm run lint && npm run typecheck && npm run build`: **0 Errors** (`dist/sw.js`: 27 precache entries, `1484.32 KiB`, toàn bộ gói `< 25 MiB` giới hạn Cloudflare Pages).
  - `CI=true npm test`: **30/30 PASS** (`8/8` test files).
- **Playwright E2E Regression (25/25 PASS):**
  - Phase 4 Offline Dictionary (`p50=22ms, p95=80.1ms < 200ms`): **6/6 PASS**
  - Phase 5 Vocabulary, FSRS-5 & Decks: **4/4 PASS**
  - Phase 6 Grammar, SafeMarkdown, Notebook, Curriculum & Content Manager: **4/4 PASS**
  - Phase 7A Two-Way Translation, AI Consent/Fallback & 10-Category Mistake Book: **3/3 PASS**
  - Phase 7B AI Assistant 10 Intents & Sentence Analyzer: **2/2 PASS**
  - Phase 8 Analytics `35/30/20/15`, Custom Session, Live Map & Fritz Shop: **3/3 PASS**
  - Phase 8.5 Real A1 Content Bank (300 vocab / 15 grammar / 300 translations): **3/3 PASS**

## 3. Chi phí, Bảo mật & Lưu trữ
- **Chi phí thực tế:** `0 VND` (0 dịch vụ trả phí, 0 billing, 0 keepalive cron, 0 Firebase TTL).
- **Quét bí mật & hygiene:** `0` tệp `.env`, `0` `data/raw/`, `0` khóa dịch vụ trong git; `GEMINI_API_KEY` chỉ nằm ở backend (gửi qua header `x-goog-api-key`, không qua URL/log).
- **Giới hạn Cloudflare Pages Free:** Tệp lớn nhất trong `frontend/public/packs/` < 200 KiB (`<< 25 MiB`).

## 4. Hướng dẫn vận hành & Rollback
- **Chạy Full Local / Tailscale (0 VND):**
  - Frontend PWA: `cd frontend && npm run build && npx vite preview --host 0.0.0.0 --port 4173`
  - Backend API (tùy chọn khi muốn dùng `GEMINI_API_KEY` hoặc đồng bộ): `dotnet run --project backend/DeutschQuest.Api/DeutschQuest.Api.csproj --urls http://0.0.0.0:5088`
- **Triển khai Cloud Free Tier (chỉ khi chủ dự án cho phép):**
  - Frontend: Cloudflare Pages nối `frontend/`, build `npm run build`, output `dist/` (đã có `_redirects` & `_headers`).
  - Backend: Render Free đọc [render.yaml](../../render.yaml) (đặt `ASPNETCORE_ENVIRONMENT=Production`, `Firebase__AllowEmulator=false`, nạp `Firebase__ProjectId`, `Firebase__AllowedUids`, `Cors__AllowedOrigins`, `GEMINI_API_KEY` trên Dashboard Render).
- **Rollback & Sao lưu thủ công:** Xuất JSON sao lưu từ `/settings`, `/notebook`, `/content` hoặc xuất CSV từ `/flashcards` trước mọi thay đổi lớn; rollback bằng `git revert` hoặc chọn lại bản deploy trước trên Cloudflare/Render.
