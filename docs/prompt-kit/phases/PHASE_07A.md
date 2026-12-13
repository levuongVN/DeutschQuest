# PHASE 7A — Translation, AI Grading & Mistake Book

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Luyện dịch hai chiều, chấm đa tầng đúng đắn, tích hợp Gemini Free Tier bắt buộc; người dùng tùy chọn bật/tắt.

## Prerequisites
Phases 3–6; reviewed translation items; Gemini provider contract; live account eligibility/quota + consent only for external calls; missing credentials do not block implementation.

## Scope
Translation practice, deterministic grader, mandatory real Gemini grading, mistakes and feedback; assistant belongs to 7B.

## Implementation Tasks
Build filters by level/topic/Kapitel/grammar/word/mistake/random/test; session draft; graded hints and diff; deterministic answer/known rules; Correct/Incorrect/NeedsReview, mandatory Gemini provider structured DTO validation; quota reservation/cache/backoff/circuit breaker; private variants; mistake taxonomy and retry, suggested grammar/exercises; history and stats; expose AI status and manual self-check.

## Technical Requirements
No exact-match-only fail; preserve case/umlaut; uncertain scores nullable; diff not proof; AI advisory and input untrusted; backend key/config, no paid fallback, redact sensitive data; idempotent attempts/quotas, no AI for deterministic results.

## Files/Modules
features/translation, mistakes, ai; backend Translation/AI/Mistakes; rubric/schema, fixtures; env.example.

## Data Requirements
MVP 300 reviewed VI↔DE sentences target; alternative answers and explanations; tags ARTICLE/CASE/CONJUGATION/WORD_ORDER/SPELLING/TENSE/PREPOSITION/VOCABULARY/CAPITALIZATION/MISSING_WORD; no unreviewed answer bank.

## UI/UX Requirements
Focused editor with umlaut keyboard, Enter behavior safe for multiline/IME, hints, word diff, Vietnamese explanation, AI quota/unavailable, self-review, grammar drawer.

## Acceptance Criteria
Both directions; exact/alternate correct; uncertain sentence not falsely wrong; 429/403/timeout/invalid JSON fallback; duplicate request no double quota; mistakes linked to practice; real AI smoke test only on approved free model with consent.

## Testing Checklist
xUnit grader golden corpus, AI schema/prompt injection/rate/concurrency/cancel tests, fake provider only test, Playwright full practice→mistake→retry; emulator persistence; live AI status PASS/BLOCKED/NOT RUN with evidence.

## Definition of Done
Deterministic/manual plus real provider code, backend/API/FE and test-double integration tests must pass for Software-ready; missing key only blocks live verification. Integration-ready requires successful real free Gemini calls both directions; do not waive. Never claim actual Gemini tested from a double.

## Expected Output
Translation engine, AI adapter, usage policy, mistake book, QA examples and budget evidence.

## Documentation Updates
AI_INTEGRATION, API_SPECIFICATION, DATABASE_SCHEMA, FREE_TIER_BUDGET, DESIGN_SYSTEM, TESTING, PROGRESS, TASKS, HANDOFF

## V2 AI implementation tasks
P07A-01 deterministic grader, P07A-02 Gemini provider/quota/privacy, P07A-03 grading UI and internal usage, P07A-04 mistake book, P07A-05 live smoke if authorized. Read 11_AI_INTEGRATION_PROMPT.md sections AI-01/02/03/05. Mandatory IAIProvider, GeminiProvider, AIGradingService, AIExplanationService, AIQuotaService, AIUsageTracking, AIResponseValidation, AIResultCache, typed API/FE; real provider even with no key; structured feedback both directions, corrected/natural sentence, explanations VI and verified grammar links. Internal remaining/reset UI, retries reserve each attempt, pending lease safe, no paid fallback, no AI-only mastery. Acceptance tests cover live HTTP contract using test doubles, quota race, restart, same ID mismatch, malformed JSON/span, privacy, offline self-check; record actual live calls BLOCKED if missing key. Update AI_USAGE_POLICY, AI_GRADING_RUBRIC, AI_PROMPTS, traceability.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
