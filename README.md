# DeutschQuest

PWA cá nhân offline-first học tiếng Đức A1–B2 (định hướng du học nghề Ausbildung) cho người Việt.

## Trạng thái hiện tại (18/12/2026)
- **Phase 0 (Discovery):** PASS
- **Phase 1 & 1.1 (DataProcessor & Alpha Dictionary Packages):** PASS (Tool-ready & Alpha Package-ready)
- **Phase 2 & 2.1 (Design System & 7-screen UI Prototype):** **Owner-Approved** ngày 18/12/2026 (`P02-04`)
- **Phase 3 (Full-stack Foundation, Auth, Firestore Security, Offline Sync, Retention/Backup & Settings):** **Emulator-ready · WAITING FOR EXTERNAL REVIEW (Gate 3)**
- **Content-ready (Phase 8.5) & Live Integration-ready (Firebase Hosted / Gemini Live):** **BLOCKED** (0/300 A1 reviewed; chưa có tài khoản cloud được chỉ định; chi phí thực tế: 0 VND)

## Chạy cục bộ (Local Emulator Stack)
1. **Firebase Emulators (Auth `9099` + Firestore `8080`):**
   ```bash
   XDG_CONFIG_HOME=/tmp/fb-cfg firebase emulators:start --only auth,firestore --project demo-deutschquest
   ```
2. **Backend `.NET 10` API (`http://127.0.0.1:5080`):**
   ```bash
   ASPNETCORE_ENVIRONMENT=Development FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
   Firebase__ProjectId=demo-deutschquest Firebase__AllowedUids=uid-test-user-a,uid-test-user-b \
   Firebase__AllowEmulator=true Firebase__UseInMemoryStoreForTests=false \
   dotnet run --project backend/DeutschQuest.Api/DeutschQuest.Api.csproj
   ```
3. **Frontend React + Vite PWA (`http://127.0.0.1:5173`):**
   ```bash
   cd frontend && VITE_USE_AUTH_EMULATOR=true VITE_API_BASE_URL=http://127.0.0.1:5080 npm run dev
   ```

## Tài liệu dự án
| Chủ đề | Tài liệu |
|---|---|
| Quality Gates & Bàn giao | [QUALITY_GATES.md](docs/QUALITY_GATES.md) · [HANDOFF.md](docs/HANDOFF.md) · [PROGRESS.md](docs/PROGRESS.md) |
| Kiến trúc, API & Schema | [ARCHITECTURE.md](docs/ARCHITECTURE.md) · [API_SPECIFICATION.md](docs/API_SPECIFICATION.md) · [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) |
| Retention, Ngân sách & Triển khai | [DATA_RETENTION.md](docs/DATA_RETENTION.md) · [FREE_TIER_BUDGET.md](docs/FREE_TIER_BUDGET.md) · [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Stack, Design System & ADR | [TECH_STACK.md](docs/TECH_STACK.md) · [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [DECISIONS.md](docs/DECISIONS.md) |
| Kế hoạch, Kiểm thử & Traceability | [TASKS.md](docs/TASKS.md) · [TESTING.md](docs/TESTING.md) · [REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md) · [KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) |

Quy tắc thao tác & gates bắt buộc: [AGENTS.md](AGENTS.md). Bộ kit sản phẩm V2: [docs/prompt-kit](docs/prompt-kit/00_START_HERE.md).
