# PHASE 10 — Listening, Writing, Ausbildung & Expansion

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Mở rộng A1–B2 theo lộ trình sau MVP, không phá core.

## Prerequisites
Phase 9 gate, design/content review; ngành nghề cụ thể optional; verified free AI availability.

## Scope
Listening, speaking support where feasible, writing, Ausbildung, advanced AI writing feedback/conversation/interview extensions (core assistant already 7B), content expansion staged.

## Implementation Tasks
Web Speech synthesis de-DE selection/speed/replay/dictation/cloze/transcript; local personal audio (no cloud billing), speech input capability detect/permission and manual fallback; writing messages/email/letters/essay, draft/timer/word count/revision/model, optional AI feedback; original situational dialogues for German life and Ausbildung, CV/Bewerbung/Anschreiben/interview/workplace vocabulary; mock interview/chat with quota consent; B2 original roadmap and quality-reviewed packs.

## Technical Requirements
No guarantee browser speech offline; no upload of personal CV/audio or sensitive details to Gemini; explicit consent and redact; AI assistant role safe/structured feedback; no paid speech APIs; link current official immigration/admin references if needed, no legal promises; preserve migrations and earlier phases.

## Files/Modules
features/listening, writing, ausbildung, ai, learning; backend Writing/AI/Content, content packs, tests.

## Data Requirements
Long-term 7k vocab/160 grammar/7k translations/3200 exercises/180 writing/340 dialogues targets; staged reviewed counts, not CEFR standards. Career templates original; industry not assumed.

## UI/UX Requirements
Audio controls/transcript keyboard-accessible; writing focus/timer optional; interview mode supportive; mobile responsive; no mic without permission.

## Acceptance Criteria
Listening works with supported voice and graceful fallback; draft persists/offline; writing AI unavailable manual rubric; interview scenario no sensitive data; pack expansion no regressions; report real reviewed counts.

## Testing Checklist
Browser capability/mic permission/unsupported tests; writing word count/draft recovery; AI quota/consent tests; Playwright listening/writing/interview flows; prior regression suite.

## Definition of Done
Deliver subphases 10a–10d independently; only completed tested features labelled available; remaining long-term content tasks open.

## Expected Output
Advanced modules, original content sets, QA and roadmap for expansion.

## Documentation Updates
REQUIREMENTS, ROADMAP, AI_INTEGRATION, DATABASE_SCHEMA, API_SPECIFICATION, DESIGN_SYSTEM, FREE_TIER_BUDGET, TESTING, PROGRESS, TASKS, HANDOFF

## V2 advanced task allocation
P10-01 listening/speaking, P10-02 writing, P10-03 Ausbildung, P10-04 A2–B2 reviewed expansion and advanced AI. Use same quota/provider/privacy from 7A/7B and event contracts; add Listening/Writing Mastery only when reliable evidence available, no AI-only promotion. No sensitive CV or audio sent. Prüfungstraining/placement future Phase 11; do not silently assume industry/exam. Update matrix and learning algorithms docs.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
