# Trạng thái Triển khai & Vận hành (Phase 3 · 18/12/2026)

## 1. Trạng thái môi trường Cloud
- **Chưa triển khai lên cloud** (không tạo Firebase Hosted project, không bật Blaze/billing, không deploy Render, không deploy Cloudflare Pages trong Phase 3).
- **Chi phí thực tế:** `0 VND`.

## 2. Đóng gói Container & CI đã xác minh cục bộ
- **Backend Docker (`backend/Dockerfile` + `.dockerignore`):**
  - Multi-stage build `mcr.microsoft.com/dotnet/sdk:10.0` -> `mcr.microsoft.com/dotnet/aspnet:10.0`, chạy dưới user non-root `app`, lắng nghe cổng `8080`.
  - Đã build thành công `docker build -f backend/Dockerfile -t deutschquest-api:phase3 .` (context `3.14 kB`, thời gian `5.5s`) và smoke test `GET /health -> 200 OK`, `GET /api/v1/me -> 401 Unauthorized`.
- **Production Fail-Closed Guards (`FirebaseOptions.ValidateOrThrow`):**
  - Khi `ASPNETCORE_ENVIRONMENT=Production`, backend **từ chối khởi động** nếu: `AllowEmulator=true`, thiếu `ProjectId`, `ProjectId` bắt đầu bằng `demo-`, thiếu `AllowedUids`, hoặc `UseInMemoryStoreForTests=true`.
- **CI Workflow (`.github/workflows/ci.yml`):**
  - Job 1: `.NET 10` restore (`--locked-mode`), build, Phase 1 DataProcessor tests + Phase 3 API unit tests.
  - Job 2: Frontend `npm ci`, ESLint, TypeScript strict, Vite PWA build, Vitest.
  - Job 3: Firebase Auth + Firestore Emulators (`firebase emulators:exec`) chạy `FirestoreEmulatorIntegrationTests` (kiểm chứng cả `firestore.rules`).
- **Biến môi trường mẫu:** [.env.example](../.env.example) (0 bí mật thật).

## 3. Điều kiện trước khi triển khai Production (Phase 9)
Cần đạt đủ 4 Readiness Gates (Tool/Pipeline, UI-approved, Content-ready, Live Integration-ready), xác minh tài khoản Firebase Spark / Render Free / Cloudflare Pages Free / Gemini Free và có phê duyệt deploy tường minh của chủ dự án.
