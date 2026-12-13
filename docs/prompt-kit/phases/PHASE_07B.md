# PHASE 7B — AI Learning Assistant & Sentence Analyzer

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.


## Objective
Trợ lý học tiếng Đức bằng tiếng Việt và phân tích câu có thể tương tác; bắt buộc MVP.

## Prerequisites
Phase 6 curriculum/notebook; 7A provider/quota/API; design approved; live credentials only for live tests.

## Scope
10 assistant capabilities and analyzer; no writing grading/interview expansion before Phase 10.

## Implementation Tasks
P07B-01 assistant endpoints/context selection; P07B-02 explanation/generation draft; P07B-03 analyzer spans, dictionary/grammar and notebook; P07B-04 FE states and integration tests; P07B-05 real free smoke when authorized. Read 11_AI_INTEGRATION_PROMPT.md AI-04/05. Explain words/grammar, near synonyms, naturalness, syntax, reasons for errors, related lessons, exercises and translation drafts, VI Q&A. Save sentence, convert to draft exercise.

## Technical Requirements
Reuse mandatory real GeminiProvider and quota/cache/security; no auto publish; validate spans and references, prompt injection defense, minimal context level/chapter/current words/topic/error; user consent; offline curated reference fallback; no sensitive data or paid features.

## Files/Modules
features/ai, sentence-analyzer, notebook; backend AI/Content/Curriculum; versioned prompt schemas.

## Data Requirements
Reviewed references only; generated drafts labelled and not mastery/answer evidence; example Gestern habe ich meinem Freund ein Buch geschenkt with nominative/dative/accusative/time/aux/participle.

## UI/UX Requirements
Accessible colored span role plus text labels, keyboard, dictionary/grammar drawer, quota/reset and cancel/loading/error/offline; mobile/light/dark.

## Acceptance Criteria
All 10 intents available; analyzer spans validated, links work, save/convert persists; no unknown links, no auto publish, no full DB sent; no key blocks live only.

## Testing Checklist
xUnit schema/context/AI double/privacy/quota, RTL states, Playwright assistant→analyzer→notebook→draft, invalid offsets/umlaut/overlap; live approved free call and evidence or BLOCKED.

## Definition of Done
Real provider code, API and FE + tests pass for Software-ready; Integration-ready only after actual Gemini grading and assistant/analyzer smoke PASS. No false claim.

## Expected Output
Assistant and analyzer, test evidence, redacted real response if authorized, draft review workflow.

## Documentation Updates
AI_INTEGRATION, AI_USAGE_POLICY, AI_PROMPTS, API_SPECIFICATION, DESIGN_SYSTEM, CONTENT_REVIEW_POLICY, TESTING, FREE_TIER_BUDGET, PROGRESS, TASKS, HANDOFF, REQUIREMENTS_TRACEABILITY

## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
