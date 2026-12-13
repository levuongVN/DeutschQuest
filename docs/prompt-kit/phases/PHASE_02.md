# PHASE 2 — UI/UX Design System & Prototype

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Định hình nhận diện DeutschQuest trước khi xây feature.

## Prerequisites
Phase 0 product scope; UI_UX_MASTER_PROMPT; Phase 1 schema/sample if ready.

## Scope
Design system và clickable prototype labelled prototype; không báo integration hoàn thành.

## Implementation Tasks
Define tokens light/dark, typography, spacing, component states, iconography; original Fritz SVG poses; app shell, desktop sidebar/mobile bottom nav; design dashboard, map, dictionary drawer, flashcard, grammar, translation exercise/results, mistake, content manager; build small interactive flows and screenshot review; create route/interaction spec.

## Technical Requirements
Use agreed React/Vite/shadcn/Tailwind/Motion once version verified; accessible contrast, reduced motion, no copyrighted mascot; avoid gradients/cards overload; no fake feature completion.

## Files/Modules
frontend/src/components, features, styles, assets/mascot, docs/DESIGN_SYSTEM.md, prototype screenshots.

## Data Requirements
Label sample content explicitly; German accents, long text, missing content and offline states.

## UI/UX Requirements
Apply visual brief; 360/390/768/1280/1440px, keyboard navigation, focus mode, umlaut keys, Ctrl+K; review desktop/mobile actual screenshots.

## Acceptance Criteria
Original visual hierarchy; task flows clickable; no overflow, clear action hierarchy, accessible labels; screenshots captured and reviewed; owner must approve prototype before dependent feature UI rollout.

## Testing Checklist
RTL basic interactions; Playwright screenshots and keyboard; contrast check/axe if compatible; reduced motion; mobile touch.

## Definition of Done
Owner-approved interactive prototype required; documented baseline alone is not enough. Prototype clearly separated from actual functionality. If approval missing, mark UI rollout BLOCKED; independent backend/data/test work may continue.

## Expected Output
Design system, SVG assets, prototype routes, screenshot paths, accessibility notes.

## Documentation Updates
DESIGN_SYSTEM, REQUIREMENTS, ROADMAP, TESTING, PROGRESS, TASKS, DECISIONS, HANDOFF

## V2 interactive prototype gate (P02-01 tokens/Fritz, P02-02 routes, P02-03 QA, P02-04 approval)
Read 05_UI_UX_MASTER_PROMPT.md. Build and run 7 real clickable screens: Dashboard, Learning Map, Vocabulary Flashcard, Dictionary, Translation Practice, Grammar Detail, Lesson Result. Each desktop/mobile light/dark (minimum 28 screenshot files), actual Playwright captures with viewport/theme in name, at least 360/390 and 1280/1440 representative widths, tablet overflow test. Navigation, meaningful sample interactions, loading/empty/error where relevant, keyboard/contrast/focus/reduced-motion; prototype fixtures clearly labeled, not production. Review screenshots visually, fix obvious defects and rerun; attach index and evidence, ask for one focused owner review of overall direction. No approval per component. Gate software prototype passes tests; UI rollout only after recorded owner approval, independent tasks allowed. Update DESIGN_SYSTEM, QUALITY_GATES, ACCEPTANCE_CRITERIA and matrix.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
