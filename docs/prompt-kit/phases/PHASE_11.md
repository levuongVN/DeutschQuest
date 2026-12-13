# PHASE 11 — Placement Test & Prüfungstraining (future)

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.


## Objective
Đánh giá đầu vào nội bộ và luyện thi sau MVP, không chứng nhận CEFR.

## Prerequisites
Phase 9 release gates and relevant Phase 10 listening/writing/speaking; exam selection optional, no copying copyrighted questions.

## Scope
Placement vocabulary/grammar/articles/conjugation/translation; exam practice Goethe/TELC/ÖSD if chosen, Lesen/Hören/Schreiben/Sprechen.

## Implementation Tasks
P11-01 item bank and placement rubric; P11-02 placement session/skip/manual chapter selection and recommendations; P11-03 exam metadata/time/session; P11-04 reviewed original exam tasks and skill history; P11-05 QA. Implement independently by selected exam; do not make core MVP dependent.

## Technical Requirements
Use reviewed versioned data and deterministic grading where possible; AI advisory only, privacy/quota from prior modules. No certification claims; preserve FSRS/history on level changes, transparent uncertainty and limited evidence.

## Files/Modules
features/placement, exams; backend Assessment, Content, Analytics; original assessment packs.

## Data Requirements
Verified public exam format references with date, no copyrighted exam copying; original questions/answer sets/rubrics; coverage by skill, uncertainty.

## UI/UX Requirements
Optional onboarding test, skip/manual override; timed mode pause rules explicit, accessibility accommodations, result strength/weakness, skill stats, no forced level.

## Acceptance Criteria
Placement recommends level/topics with evidence and uncertainty, skip works; chosen exam timed session and history correct; no official certification claim; each supported skill works or clearly unavailable.

## Testing Checklist
Unit scoring/threshold/no evidence/timer, RTL accessibility, E2E skip/complete/override/exam history, offline and quota regression, content license/QA.

## Definition of Done
Only implemented tested exam/skill modes marked available; not an MVP gate, no unverified official claim.

## Expected Output
Placement and selected exam module, original reviewed bank, tests and coverage.

## Documentation Updates
REQUIREMENTS, ROADMAP, CONTENT_GUIDELINES, CONTENT_COVERAGE, LEARNING_ALGORITHMS, TESTING, PROGRESS, TASKS, HANDOFF, REQUIREMENTS_TRACEABILITY

## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
