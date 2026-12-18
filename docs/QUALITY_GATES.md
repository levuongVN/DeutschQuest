# Quality Gates và tiêu chí nghiệm thu

Tài liệu chung cho QUALITY_GATES và ACCEPTANCE_CRITERIA.

## Gate 0 · Discovery (13/12/2026) — PASS
- Repo thật, bootstrap đúng kit, stack giữ nguyên, audit 8 nguồn với SHA-256, 10/10 mục alpha tự biên soạn có bằng chứng ([Phiếu đối chiếu](../reports/data-audit/alpha-tu-gioi-thieu.md)), Free Tier matrix công khai và ADR.

## Gate 1 · DataProcessor & Dictionary Packages (Phase 1.1 · 18/12/2026) — PASS (Tool-ready & Alpha Package-ready)
- Đủ 7 shard/index `.json.gz` + manifest + `LICENSE_NOTICES.md` hợp lệ (`cc-by-sa-wiktionary`, `cc-by-tatoeba`), `verify-pack` PASS, 3 lần chạy độc lập (gồm đảo thứ tự `S7→S3→S2→S1`) cho `0 diff`, `15/15` xUnit PASS (`0 Skipped`). Đã được external review chấp thuận.

## Gate 2 · UI/UX Design System & Interactive Prototype (Phase 2.1 · 18/12/2026) — OWNER-APPROVED
- `P02-01`, `P02-02`, `P02-03` PASS (7 màn hình, 28 ảnh thật Desktop/Mobile Light/Dark, WCAG AA, shadcn/ui).
- `P02-04`: **Chủ dự án chính thức duyệt giao diện ngày 18/12/2026**. Hai lỗi nhỏ còn lại từ Phase 2.1 (vô hiệu hóa kết quả dịch cũ khi sửa đáp án; focus restoration cho Dictionary/Grammar Drawer) đã được sửa và có regression tests PASS ở đầu Phase 3.

## Gate 3 · Full-Stack Foundation, Auth, Firestore Security, Offline Sync, Retention & Settings (Phase 3 · 18/12/2026) — DONE & VERIFIED (Emulator-ready)

| Tiêu chí Phase 3 (`P03-01`..`P03-05`) | Trạng thái | Bằng chứng đo được |
|---|---|---|
| Phase 2.1 micro-fixes + regression tests | **PASS** | RTL `2/2` + Playwright `E2E-08a`, `E2E-08b` PASS (`TranslationPage` hủy kết quả cũ khi sửa; focus trả về đúng nút mở cả Dictionary & Grammar Drawer). |
| `P03-01` Full-stack Foundation (`.NET 10` Modular Monolith + React PWA + Docker + CI 3 jobs) | **PASS** | `dotnet build DeutschQuest.slnx` (`0W/0E`, 7 projects), `0` vulnerable NuGet; `npm audit --omit=dev` `0` vulnerable runtime; `docker build` + smoke test `/health` (`200`) & `/api/v1/me` (`401`) PASS; `ci.yml` đủ 3 job (gồm `firebase-emulator-integration`); `dist/sw.js` `NetworkOnly` cho `/api/**` & Firebase. |
| `P03-02` Firebase Auth, API-only Firestore & Security (`firestore.rules` + UID isolation) | **PASS (Emulator)** · **BLOCKED (Hosted Live Google)** | Backend unit `11/11` PASS; Live Firebase Auth+Firestore Emulator test `1/1` PASS (`FirebaseAdminTokenVerifier`, Firestore Emulator lưu thật, `Count()` aggregation, expired cursor `410`, User A/B cô lập, `firestore.rules` trả `403 PERMISSION_DENIED` cho client trực tiếp). |
| `P03-03` Offline-first Dexie UID-scoped & Sync Engine | **PASS** | Vitest `6/6` (0 warning, gồm multi-tab leader lock `withSyncLeaderLock`) + Playwright `E2E-03`, `E2E-04`, `E2E-06`: ghi atomic outbox, retry mất ACK giữ nguyên `operationId` (`DuplicateReplay`), pull cursor hữu hạn + `410` expired cursor + tombstones, conflict UI không ghi đè âm thầm, đổi User A→B không lộ cache và logout giữ nguyên pending outbox. |
| `P03-04` Retention 180 ngày, Checkpoint `410`, Backup JSON SHA-256 & Restore Dry-run/Confirm | **PASS** | Unit + Live Emulator (`Count()` aggregation tiết kiệm quota Spark) + Playwright `E2E-05` (dry-run `0` writes) & **`E2E-05b` (Confirmed Restore `replace`, `confirmed=true`)**: chặn compaction khi thiết bị thiếu ACK hoặc offline >180 ngày, từ chối stale epoch/expired cursor bằng `410`, backup SHA-256 chống cross-UID. |
| `P03-05` Settings & User Profile vertical slice thật | **PASS (Emulator)** | Playwright `11/11 PASS` (`E2E-01`..`E2E-09` + `E2E-05b`) + 13 ảnh chụp thật Desktop/Mobile Light/Dark tại [SCREENSHOT_INDEX.md](../reports/ui-phase3/SCREENSHOT_INDEX.md); curriculum contract giữ trung thực `editionVerified: false`. |

## Tổng hợp 4 Readiness Gates toàn dự án
1. **Tool / Pipeline-ready (Gate 1):** **PASS** (Alpha Package-ready; full corpus expansion tách riêng).
2. **UI-approved (Gate 2 · `P02-04`):** **PASS — OWNER-APPROVED (18/12/2026)**.
3. **Full-stack Emulator-ready (Gate 3 · Phase 3):** **DONE & VERIFIED (Emulator-ready — sẵn sàng chuyển sang Phase 4 Dictionary Integration)**.
4. **Content-ready (Phase 8.5):** **BLOCKED** (`0/300` A1 reviewed; 10 mục alpha vẫn là `Draft`).
5. **Live Integration / Production-ready (Firebase Hosted + Gemini Live + Phase 9):** **BLOCKED** (chưa có Firebase Hosted project/UID thật, chưa xác minh quota Gemini free và chưa có phê duyệt deploy; chi phí thực tế `0 VND`).
