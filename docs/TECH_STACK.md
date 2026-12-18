# Công nghệ và môi trường · 13/12/2026

Stack bắt buộc giữ đủ theo [mục 2 đặc tả](prompt-kit/PROJECT_REQUIREMENTS_V2.md). Frontend React, TypeScript strict, Vite, Tailwind, shadcn/ui, React Router, TanStack Query, Zustand, Axios, React Hook Form, Zod, Motion, Recharts, Lucide React, Sonner, React Markdown, Dexie/IndexedDB, PWA. Backend ASP.NET Core Web API .NET 10 LTS, Firebase Admin, Google.Cloud.Firestore, FluentValidation, Serilog, OpenAPI, Docker, xUnit. DataProcessor là .NET Console ở Phase 1, SQLite chỉ xử lý offline. Script Python hiện tại chỉ đo snapshot.

| Lệnh tại máy | Kết quả | Đối chiếu |
|---|---|---|
| dotnet --version / --list-runtimes | SDK 10.0.404, ASP.NET Core và .NETCore.App 10.0.15 | .NET 10 thuộc nhánh LTS. [Microsoft](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core) |
| node --version / npm --version | v26.5.0 / 11.17.0 | Major 26 đáp ứng ngưỡng Node 20.19+ hoặc 22.12+ của Vite. Xác minh patch và peer dependencies khi tạo lockfile. [Node](https://nodejs.org/en/about/previous-releases) · [Vite](https://vite.dev/guide/) |
| docker --version | CLI 29.6.1 | Chưa build image hoặc kiểm daemon. |
| firebase --version | 15.32.1, mã thoát 0 khi dùng XDG_CONFIG_HOME tạm | Lần đầu update-check thiếu quyền ghi. Phiên bản CLI không xác nhận project. [Admin SDK phía server](https://firebase.google.com/docs/admin/setup) |
| java --version / python3 --version / sqlite3 --version | Temurin 21.0.5 / 3.8.20 / 3.51.0 | Dùng thư viện chuẩn Python để đọc dữ liệu ở chế độ immutable. |

Firebase công bố Admin .NET SDK hỗ trợ .NET 6+ và khuyến nghị 8+, nên net10.0 phù hợp ở mức target. Hướng dẫn sử dụng thư viện Firestore C# tại [Google Cloud](https://cloud.google.com/dotnet/docs/reference/Google.Cloud.Firestore/latest).

## NuGet dependencies đã pin cho Phase 1 (18/12/2026)

Solution [DeutschQuest.slnx](../DeutschQuest.slnx) dùng `net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`, `RestorePackagesWithLockFile=true` ([Directory.Build.props](../Directory.Build.props)). Đã kiểm NuGet Audit với 0 cảnh báo/advisory:
- `Microsoft.Data.Sqlite.Core` `10.0.5` + `SQLitePCLRaw.bundle_e_sqlite3` `3.0.2` (chọn bản 3.x thay vì 2.1.11 để tránh GHSA-2m69-gcr7-jv3q).
- `SharpCompress` `0.48.0` (chọn bản 0.48.0 để tránh GHSA-6c8g-7p36-r338).
- `Microsoft.NET.Test.Sdk` `17.13.0`, `xunit` `2.9.3`, `xunit.runner.visualstudio` `3.0.2`.
- Lockfiles: [tools/DeutschQuest.DataProcessor/packages.lock.json](../tools/DeutschQuest.DataProcessor/packages.lock.json) · [tests/DeutschQuest.DataProcessor.Tests/packages.lock.json](../tests/DeutschQuest.DataProcessor.Tests/packages.lock.json).

Frontend npm lockfile, backend ASP.NET Core và test Firebase emulator là NOT RUN (thuộc Phase 2–3).
