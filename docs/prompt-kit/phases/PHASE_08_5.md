# PHASE 8.5 — Content Production & Quality Assurance

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.


## Objective
Hoàn thiện nội dung A1 thật, gate Content-ready độc lập.

## Prerequisites
Phase 1 reproducible licensed pipeline, 5–7A exercise/schema, 6 review workflow; 8 coverage/recommender inputs. Authoring may begin earlier independently; final gate before 9 production.

## Scope
Reviewed A1 vocabulary/grammar/translation/exercises; not UI mock or B2 mass expansion.

## Implementation Tasks
P085-01 audit and gaps; P085-02 source licensing and original authoring; P085-03 bilingual/manual review queue; P085-04 validation/coverage/duplicates/export/report CLI; P085-05 publish gate and real counts. Read 10_CONTENT_PRODUCTION_PROMPT.md; check German and Vietnamese, level, duplicate, links, all answers and provenance.

## Technical Requirements
Versioned immutable reviewed records, reviewer evidence, no AI-only review claim, no unreviewed answer bank, reproducible CLI and nonzero invalid gate; license isolation and SHA-256.

## Files/Modules
tools/DeutschQuest.DataProcessor, content/, reports/content, review workflow, tests.

## Data Requirements
>=300 reviewed A1 unique entries including >=50 verbs, >=15 populated topics, >=15 complete lessons, >=300 reviewed unique translations across both directions, >=150 reviewed grammar exercises; 0 broken links/missing answers/duplicate counting; source/review status.

## UI/UX Requirements
Review queue with preview, search/filter, corrections and rejected reason; actual content available in study UI and chapter filters.

## Acceptance Criteria
CLI actual counts meet all thresholds; publish only reviewed licensed items; independent bilingual evidence and no fabricated human review; otherwise explicit deficit and BLOCKED Content-ready.

## Testing Checklist
CLI fixture failures (dup, inflection, missing answer/license, broken link), real corpus validation, sampled bilingual QA, package hash, E2E study actual items both directions, restore version.

## Definition of Done
Content-ready only with all counts and review/quality gates; software readiness separate. If insufficient, list actual/missing/reason/next/user review work; no release complete.

## Expected Output
QA reports JSON/MD, approved packs, review queue, coverage matrix, exact commands and evidence.

## Documentation Updates
CONTENT_GUIDELINES, CONTENT_COVERAGE, CONTENT_REVIEW_POLICY, DICTIONARY_PIPELINE, QUALITY_GATES, ACCEPTANCE_CRITERIA, REQUIREMENTS_TRACEABILITY, TESTING, PROGRESS, TASKS, HANDOFF

## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
