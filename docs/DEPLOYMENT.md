# Triển khai, Vận hành & Rollback (Phase 9 · 19/12/2026)

## 1. Trạng thái hiện tại
- **Full Local / Tailscale Ready:** **PASS** (chạy 100% offline-first trên Mac/điện thoại, chi phí `0 VND`).
- **Cloud Production (Cloudflare Pages + Render Free + Firebase Hosted + Live Gemini):** **PREPARED / BLOCKED** (đã chuẩn bị đầy đủ cấu hình & kiểm chứng container; chưa deploy lên cloud và chưa tạo tài khoản/billing vì chủ dự án ưu tiên chạy local/Tailscale).

## 2. Cấu hình triển khai đã chuẩn bị
- **Cloudflare Pages Free (`frontend/public/_redirects`, `frontend/public/_headers`):**
  - SPA fallback `/* /index.html 200`.
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`), `no-store` cho `index.html`/`sw.js`, `immutable` cho `/assets/*`.
- **Render Free Docker ([render.yaml](../render.yaml) & [backend/Dockerfile](../backend/Dockerfile)):**
  - Multi-stage `.NET 10 LTS`, user non-root `$APP_UID`, tự nhận biến `$PORT` động (`8080` mặc định), `plan: free`, `healthCheckPath: /health`, không có keepalive cron hay addon trả phí.
  - Đã kiểm chứng thực tế: `docker build -f backend/Dockerfile -t deutschquest-api:phase9 .` + smoke test với `PORT=8099` trả `GET /health -> 200`, `GET /api/v1/me -> 401`, `GET /openapi/v1.json -> 200`.
- **Production Fail-Closed Guards (`FirebaseOptions.ValidateOrThrow`):**
  - Tự từ chối khởi động ở `Production` nếu `AllowEmulator=true`, thiếu `ProjectId`, `ProjectId` bắt đầu bằng `demo-`, thiếu `AllowedUids` hoặc bật in-memory store.
- **CI Workflow ([.github/workflows/ci.yml](../.github/workflows/ci.yml)):** 3 job đầy đủ (`.NET 10`, Frontend PWA + Vitest, Firebase Auth+Firestore Emulator Integration + `firestore.rules`).

## 3. Chạy hằng ngày Full Local / Tailscale
```bash
# 1. Mở Frontend PWA (truy cập được từ máy Mac & điện thoại qua Tailscale)
cd frontend && npm run build && npx vite preview --host 0.0.0.0 --port 4173

# 2. (Tùy chọn) Bật Backend .NET 10 khi muốn dùng GEMINI_API_KEY miễn phí
GEMINI_API_KEY=<key-tu-aistudio> dotnet run --project backend/DeutschQuest.Api/DeutschQuest.Api.csproj --urls http://0.0.0.0:5088
```

## 4. Rollback & Sao lưu
- Người học tự chủ sao lưu bằng nút xuất JSON/CSV tại `/settings`, `/flashcards`, `/notebook`, `/content`.
- Rollback mã nguồn/container bằng `git checkout <tag-or-sha>` hoặc chọn bản build trước trên Cloudflare Pages / Render. Xem thêm [PHASE_09_RELEASE_AUDIT.md](../reports/release/PHASE_09_RELEASE_AUDIT.md).
