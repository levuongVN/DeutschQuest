# PHASE 9 — Hardening, E2E & Free Deployment

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Nghiệm thu MVP, tối ưu chi phí, sẵn sàng triển khai an toàn.

## Prerequisites
Phases 0–8.5 gates; independent prep allowed if specific gate BLOCKED, production cannot waive Content-ready or live Integration-ready; deployment prompt; actual account access for production smoke test only.

## Scope
Audit, test, performance, PWA, docs and deployment prep; no paid provisioning.

## Implementation Tasks
Run full build/typecheck/lint/unit/integration/e2e; security review auth/cross UID/Rules, secret scan, dependency advisories; offline/restore/cold start, UI/mobile/keyboard; measure startup/RAM/network/index usage; audit reviewed content counts; verify Cloudflare/Render/Firebase/Gemini terms; prepare static SPA routes, Docker nonroot/PORT, env, CORS/Auth domains, Firestore indexes/rules, rollback and manual backup; deploy only with explicit permission.

## Technical Requirements
No prod credentials in CI; no paid addons; check free plan after setup; separate dev/prod; no keepalive; no force reset; do not claim actual deployment on generated URL.

## Files/Modules
frontend/dist, Dockerfile, deployment config, scripts, CI, docs, reports/test-evidence.

## Data Requirements
Validate manifests/license notices, real reviewed counts, export/import schema; no public personal data; audit content shortfalls.

## UI/UX Requirements
Mobile/desktop screenshot set, accessibility, error/empty/offline/cold-start and AI disabled state.

## Acceptance Criteria
Full tests PASS or explicit blocked acceptance; budget actual measurements; no critical known vulnerabilities unresolved; pack limits; restore drill in emulator; smoke deployed endpoints only when authorized; truthful production status.

## Testing Checklist
Vitest/RTL/Playwright/xUnit/emulator, Docker runtime, network offline/slow, regression, screenshot checks, storage eviction, cost/load bounded, real Google/AI only if available.

## Definition of Done
Four readiness gates separate; Production-ready requires Software-ready, Content-ready (8.5), Integration-ready (real Gemini and Firebase), owner UI approval, authorized deployment/live smoke/account verification and no unresolved critical issues.

## Expected Output
Release checklist, test results, deployment runbook, rollback, actual URL if deployed, handoff.

## Documentation Updates
DEPLOYMENT, TESTING, FREE_TIER_BUDGET, KNOWN_ISSUES, PROGRESS, TASKS, DECISIONS, HANDOFF, README

## V2 release audit
P09-01 full regression/security; P09-02 UI screenshots/accessibility/performance; P09-03 content gate/matrix; P09-04 cost/retention/restore; P09-05 deployment preparation and optional authorized live verification. Read 08_CODE_REVIEW_PROMPT.md, 09_DEPLOYMENT_PROMPT.md, 15_DATA_RETENTION_PROMPT.md. Validate 1/3/5 year storage incl indexes/metadata, cleanup reads/writes/deletes, stale device recovery, backup preview, no paid TTL/scheduler. Live Gemini grading both directions and assistant/analyzer with verified free account and consent; no key BLOCKED integration. Verify all mandatory IDs; Phase 8.5 actual QA counts and Phase 2 owner approval; no blocked critical gate waived for production. Update DATA_RETENTION, QUALITY_GATES, ACCEPTANCE_CRITERIA, matrix.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
