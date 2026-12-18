# Công nghệ, Môi trường & Dependencies đã pin (Phase 0–3 · 18/12/2026)

Giữ nguyên 100% stack bắt buộc theo [PROJECT_REQUIREMENTS_V2.md](prompt-kit/PROJECT_REQUIREMENTS_V2.md) (0 VND dịch vụ, không Supabase/Postgres/VPS/paid services).

## 1. Toolchain đã xác minh tại máy
| Công cụ | Phiên bản thực tế | Ghi chú |
|---|---|---|
| `.NET SDK / Runtime` | `10.0.404` / `10.0.15` (LTS) | Dùng cho cả `DataProcessor` (Phase 1) và `DeutschQuest.Api` Modular Monolith (Phase 3). |
| `Node.js / npm` | `v26.5.0` / `11.17.0` | Đáp ứng Vite 6; Playwright chạy qua Node API (`e2e/*.mjs`). |
| `Firebase CLI` | `15.32.1` | Chạy Auth Emulator (`9099`) & Firestore Emulator (`8080`) với Temurin JDK `21.0.5`. |
| `Docker` | CLI `29.6.1` (daemon khả dụng) | Đã build thành công `backend/Dockerfile` (`deutschquest-api:phase3`) & smoke test `/health` + `401`. |

## 2. Backend NuGet Dependencies (0 vulnerable packages — đã kiểm `dotnet list package --vulnerable --include-transitive`)
- Solution [DeutschQuest.slnx](../DeutschQuest.slnx): `net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`, `RestorePackagesWithLockFile=true` ([Directory.Build.props](../Directory.Build.props)).
- **Phase 1 (`DataProcessor`):** `Microsoft.Data.Sqlite.Core 10.0.5`, `SQLitePCLRaw.bundle_e_sqlite3 3.0.2`, `SharpCompress 0.48.0`.
- **Phase 3 (`Api` / `Application` / `Infrastructure` / `Tests`):**
  - `FirebaseAdmin 3.1.0`, `Google.Cloud.Firestore 3.10.0`
  - `FluentValidation 12.1.1`, `FluentValidation.DependencyInjectionExtensions 12.1.1`
  - `Serilog.AspNetCore 9.0.0`
  - `Microsoft.AspNetCore.OpenApi 10.0.5`, `Microsoft.OpenApi 2.7.5` (pin tường minh để khắc phục GHSA-v5pm-xwqc-g5wc)
  - `Microsoft.AspNetCore.Mvc.Testing 10.0.5`, `xunit 2.9.3`, `xunit.runner.visualstudio 3.0.2`
- Toàn bộ 7 project đều có `packages.lock.json` đã pin.

## 3. Frontend npm Dependencies (`frontend/package-lock.json`)
- **Runtime (0 lỗ hổng khi kiểm `npm audit --omit=dev`):**
  - `react 19.1.0`, `react-dom 19.1.0`, `react-router-dom 7.18.8`
  - `firebase 13.5.1`, `dexie 4.0.11`, `axios 1.19.1`, `@tanstack/react-query 5.80.6`, `zustand 5.0.5`
  - `react-hook-form 7.57.0`, `zod 4.6.7`, `@hookform/resolvers 5.2.2`
  - `tailwindcss 4.1.7`, `lucide-react 0.511.0`, `motion 12.12.1`, `@radix-ui/react-dialog 1.1.14`, `@radix-ui/react-slot 1.2.3`, `class-variance-authority 0.7.1`, `@fontsource/be-vietnam-pro 5.2.5`
- **Dev / Build / Test:** `vite 6.4.6`, `vite-plugin-pwa 1.0.0`, `vitest 3.2.7`, `@testing-library/react 16.3.0`, `@playwright/test 1.52.0`, `fake-indexeddb 6.0.1`, `typescript 5.8.3`, `eslint 9.27.0`. (Lưu ý: còn các cảnh báo dev-only ở `vitest`/`tinypool`/`tar`/`typescript-eslint` không đi vào production bundle; đã ghi nhận tại [KNOWN_ISSUES.md](KNOWN_ISSUES.md).)
