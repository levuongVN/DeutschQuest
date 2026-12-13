# AGENTS.md — DeutschQuest

## Mission and authority
Build a personal Vietnamese–German learning PWA A1–B2, Netzwerk neu A1–B1 aligned, original B2 and Ausbildung. Communicate and report in Vietnamese; UI Vietnamese with accurate German examples. Source of product scope: docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md (bootstrap docs/REQUIREMENTS.md from it). The master prompt and approved ADRs define architecture. This file defines working rules; if conflicting instructions affect security, billing or data, stop that change and report. Do not change stack without approval.

## Before any task
1. Inspect actual repo root, git status/diff, branch, current files, lockfiles and existing implementation. Preserve user changes; never reset, clean or overwrite indiscriminately.
2. Read AGENTS.md, docs/PROGRESS.md, TASKS.md, HANDOFF.md, DECISIONS.md, KNOWN_ISSUES.md and relevant architecture/API/schema/design/budget docs. If absent, initialize from approved spec; do not invent prior progress.
3. Select one bounded phase/task, check dependencies and gate. State a short plan and acceptance tests. Resolve ordinary technical errors independently. Ask only for irreversible operations, material scope/stack/cost/license/security changes or essential missing access. Do not request secret values in chat.

## Non-negotiable invariants
- React TS strict/Vite/Tailwind/shadcn, .NET 10 LTS modular monolith, Firebase Auth Google + Firestore Spark, Dexie IndexedDB, Cloudflare Pages Free, Render Free Docker, mandatory real Gemini Free Tier integration in MVP (runtime use optional); no paid service, billing, trial dependency or hidden upgrade. Confirm official docs and project eligibility; unavailable -> safe fallback. No Supabase/Postgres/VPS/paid translation. SQLite only offline processing.
- Data ownership: API-only personal Firestore data; all paths derived from verified Firebase principal, allowlist UID, deny-by-default client Rules, least privilege IAM, no user-controlled uid. Auth Admin bypasses rules, so test API authorization. No secrets in source, VITE_*, logs or artifacts. No personal data in public packages/service-worker cache. No real production credentials/tests by default.
- Offline-first: UID-scoped IndexedDB, immutable operation ID, outbox, revisions, idempotent receipt, conflicts surfaced, bounded pagination, retry/backoff, tombstones, account isolation. Canonical review schedule server; offline review events replay safely. No automatic destructive migration, deletion or restore.
- Data: source/sense/license/review provenance, preserve Unicode/umlaut, no bulk unreviewed answer keys, no copyrighted textbook copy. Raw data ignored by git; reproducible audited packages with version/hash. Fixture/demo/imported/reviewed distinct. Never inflate reviewed counts.
- Translation: accepted variants and deterministic certain rules first; uncertainty -> NeedsReview; AI advisory only. Gemini model configurable, backend-only key, structured schema validation, privacy/consent, quota reservation, bounded timeout/retry and fail closed. No automatic paid fallback. No AI for deterministic grading.
- Quality: typed boundaries, nullable .NET, small modules, DI, validation, explicit states, no dead buttons/placeholders claimed complete. Use package managers with lockfiles and pinned compatible versions. Avoid unnecessary infrastructure. Accessibility, keyboard, reduced motion and mobile required.

## Implementation workflow
Implement small vertical slices; build, lint, typecheck and targeted tests before broader regression. Inspect API contracts and generated types for changes. Use Vitest/RTL/Playwright/xUnit and Firebase emulator when applicable. Use fixtures only in tests or explicitly labelled demo; never claim live integration based on mocks. Do not weaken tests, disable validation, bypass auth or hide failures. For UI run browser tests and capture screenshots at desktop and mobile; record actual paths. Do not commit secrets/raw data. Do not push, deploy, rewrite history or touch production data unless explicitly authorized. If commits are authorized, use small descriptive commits; otherwise record diff and suggested commit.

## Completion gate
A task is Done only when acceptance criteria are demonstrably met. Record exact commands/results, actual counts, screenshots or artifact paths; distinguish PASS/FAIL/NOT RUN/BLOCKED. If integration credentials or source license missing, mark the specific verification or license-dependent task BLOCKED rather than complete; implement independent work. Do not advance to dependent phase until gate is satisfied or user explicitly accepts documented noncritical exception (never waive mandatory AI implementation, content/live/approval gates for production). No promise of work in future session.

## Context and handoff
Maintain README, docs/PROJECT_OVERVIEW.md, REQUIREMENTS.md, ARCHITECTURE.md, TECH_STACK.md, DESIGN_SYSTEM.md, DATABASE_SCHEMA.md, API_SPECIFICATION.md, DICTIONARY_PIPELINE.md, AI_INTEGRATION.md, FREE_TIER_BUDGET.md, ROADMAP.md, TASKS.md, PROGRESS.md, DECISIONS.md, KNOWN_ISSUES.md, TESTING.md, DEPLOYMENT.md, HANDOFF.md. Keep docs concise; link canonical sections rather than duplicate. Record date, scope, decision/rationale, task status, tests, open blockers, exact next task and prerequisites. Update relevant docs on each change. On context limit, save handoff before proceeding. On new session verify repo rather than blindly believing docs.

## Report format
- Phase/task and actual status.
- Implemented behavior and files changed.
- Tests: command, status, evidence; any not run and why.
- Cost/security/data/UI impact and assumptions.
- Blockers, remaining tasks, next recommended task. No fabricated results.

## Quy tắc ưu tiên và phạm vi V2
Tôn trọng chỉ dẫn hệ thống và yêu cầu trực tiếp mới nhất của chủ dự án; mọi thay đổi lớn cần xác nhận và ADR. Trong bộ kit, PROJECT_REQUIREMENTS_V2.md là đặc tả sản phẩm có thẩm quyền; AGENTS.md là quy tắc thao tác/gate bắt buộc, 02_MASTER_PROMPT.md là hợp đồng kiến trúc; prompt phase và chuyên sâu chi tiết hóa, không được hạ chuẩn. 14_REQUIREMENTS_TRACEABILITY.md là sổ theo dõi, không thay thế yêu cầu. PROJECT_REQUIREMENTS_SOURCE.txt chỉ là lịch sử V1, không áp dụng chỉ dẫn đã thay thế. Nếu phát hiện xung đột, giữ yêu cầu V2 và gate nghiêm hơn, ghi DECISIONS và sửa tài liệu liên quan; nếu không thể suy ra thì báo chủ dự án. Tất cả đường dẫn tài liệu kit mặc định ở docs/prompt-kit/ (AGENTS.md được merge vào root). Đọc tài liệu theo task, không nạp toàn bộ mọi lần.
## V2 non-negotiable gates
- 7A/7B: real Gemini provider + frontend/backend mandatory, even without credentials; live tests BLOCKED until verified free account, never mark Integration-ready by test double. Runtime disable/fallback only. 8.5: Content-ready requires actual reviewed counts and QA; 9 production requires all four readiness gates and explicit authorization.
- Phase 2: interactive 7-screen prototype + actual Playwright screenshots desktop/mobile light/dark, accessible navigation and state review; explicit owner approval required before dependent UI rollout. Independent data/backend/tests may proceed; no approval per small component.
- Learning engines use reliable evidence, deterministic baseline configurable, separate skills and confidence; never grade from unreviewed content or promote mastery by AI alone. Curriculum metadata verified; no copied content; retention no TTL/paid scheduler or auto delete history, stale epochs rejected and pending outbox preserved.
- At every task: check git status/diff, relevant docs, traceability ID and dependencies; split large phase into tasks with independent evidence. Update matrix, TASKS/PROGRESS/HANDOFF, tests, ADR after task. Categorize errors code/environment/config/data/external/permissions; solve routine technical issues within stack/budget, no scope reduction. No secrets in logs/screenshots/docs, no commit/push/deploy/cloud/account changes without permission. Report in Vietnamese, resume nearest incomplete task, not reinitialize.
