# PHASE 3 — Foundation, Auth, Firestore & Offline Sync

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Secure runnable full-stack foundation with one real user-data slice.

## Prerequisites
Phase 0 gates; Phase 2 design tokens; Firebase project config or emulator; no real secrets in repo.

## Scope
Initialize frontend/backend, auth, API, security, sync primitives, settings, backup baseline.

## Implementation Tasks
Scaffold solution projects and React feature layout; OpenAPI DTOs, ProblemDetails, validation/Serilog DI; Firebase Google login + verify token/allowlist UID; emulator and deny-direct Rules; settings/profile; UID-scoped Dexie outbox, operation receipt transaction, revision, pull cursor/tombstones; API retry and offline shell; versioned export/import dry-run; Dockerfile and CI.

## Technical Requirements
API-only personal data; no client Firestore writes; no uid from body; CORS explicit origins, cancellation/body caps; no secrets; ID token refresh; use service-worker cache public only; emulator dev and fail closed production; health no DB ping.

## Files/Modules
frontend/, backend/DeutschQuest.{Api,Application,Domain,Infrastructure,Tests}/, firestore.rules, firestore.indexes.json, firebase.json, .env.example, Dockerfile, CI.

## Data Requirements
Schema for users/settings and sync collections; migrations explicit; test identities separated.

## UI/UX Requirements
Login/access denied/logout, settings, offline status, conflict/pending states, cold-start notice, account switch safety.

## Acceptance Criteria
App builds; authorized account settings persist and reload; unauthorized 401/403; no cross UID; duplicate operation once; offline edit/online sync; conflict and logout handled; export/restore preview; live Google check only if authorized credentials.

## Testing Checklist
Vitest/RTL, xUnit API auth tests, Firestore emulator Rules, integration retry/replay/stale revision/tombstones, Playwright login test via emulator and offline/online/account switch, Docker build.

## Definition of Done
All core emulator tests pass; production Firebase credentials/real Google verification explicitly pending if unavailable.

## Expected Output
Runnable scaffold, API schema, security and sync contract, test evidence and setup commands.

## Documentation Updates
ARCHITECTURE, DATABASE_SCHEMA, API_SPECIFICATION, TECH_STACK, DEPLOYMENT, FREE_TIER_BUDGET, TESTING, PROGRESS, TASKS, HANDOFF

## V2 sync/retention tasks
P03-01 scaffold/auth; P03-02 API and security; P03-03 outbox/receipts/cursor/tombstones/revisions; P03-04 retention epoch/checkpoint and versioned backup/restore; P03-05 settings/current curriculum selection contract and event IDs. Read 15_DATA_RETENTION_PROMPT.md. No prune without safe checkpoint; stale device resync preserves outbox and rejects stale epoch, no resurrection. Add restore dry-run + checksum, pending outbox and conflicts preserved; bounded cleanup of ephemeral cache only, no TTL/scheduler/billing. Implement API/back-end independently if UI gate waiting; dependent UI requires Phase 2 approval. Test >180d offline, expired receipts, stale epoch, account switch and restore. Docs DATA_RETENTION, QUALITY_GATES, matrix.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
