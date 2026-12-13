# PHASE 6 — Grammar & Content Manager

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Thư viện ngữ pháp có thể mở rộng không sửa code, content review workflow.

## Prerequisites
Phases 3–5; data/content schema; design baseline; verified mapping edition or generic A1 topics.

## Scope
Grammar lessons, exercises, bookmarks/notes, CRUD for vocab/deck/grammar/translation/Kapitel.

## Implementation Tasks
Create versioned content model, Markdown renderer safe by default; list/search/filter level/topic/case; lesson sections concept/formula/table/examples/exceptions/errors/exercises; side panel; CRUD drafts, preview, validation, review/publish/reject; versioned import/export and answer variant editing, hints/explanations; map Kapitel metadata without copying textbook.

## Technical Requirements
Disable raw HTML or sanitize allowlist; validate link schemes, no XSS; stable IDs/revisions; immutable published versions referenced by attempts; personal edits not override licensed pack; license/source checks; no unreviewed auto grade.

## Files/Modules
features/grammar, content-manager, learning, backend Content/Grammar, static content packs, schemas.

## Data Requirements
Original reviewed MVP target 15 lessons/150 exercises; cover relevant A1 Dativ/Akkusativ/Perfekt etc; track A2–B2 future; no copied textbook.

## UI/UX Requirements
Readable lesson layout, tables on mobile, split-panel lookup without losing attempt, markdown preview, draft badges, keyboard.

## Acceptance Criteria
CRUD persists, preview matches rendered content; XSS blocked; published version reproducible; attempt history unaffected by edits; import invalid rows rejected with reasons; real reviewed content report.

## Testing Checklist
Unit validation/versioning, sanitizer attack fixtures, integration authorization and conflict, RTL preview, Playwright create→publish→practice→bookmark→reload.

## Definition of Done
Functional content editing/learning and published content gate documented separately; do not claim counts lacking review.

## Expected Output
Grammar UI, content editor, version schema, initial lessons/exercises and QA report.

## Documentation Updates
REQUIREMENTS, DATABASE_SCHEMA, API_SPECIFICATION, DESIGN_SYSTEM, DICTIONARY_PIPELINE, TESTING, PROGRESS, TASKS, HANDOFF

## V2 curriculum and notebook tasks
P06-01 grammar library/side panel; P06-02 Content Manager/revision/review; P06-03 curriculum hierarchy/edition mapping; P06-04 Personal Notebook; P06-05 integration. Read 13_CURRICULUM_PROMPT.md. Support Textbook→Edition→Level→Volume→Kapitel→objectives and links to vocabulary, grammar, Redemittel, exercises, Kapiteltest, personal notes; A1.1–B1.2 verified metadata, independent B2. No invented titles, generic labelled until edition verified. Choose active Kapitel, mark learned, progress, teacher entries, chapter tests, translations/mistakes/review filters multi-chapter; textbook switch preserves history. Notebook date/chapter/word/grammar/tag/search, safe Markdown tables, teacher examples, linked IDs, flashcard draft conversion, import/export, offline conflicts. User edits scoped privately. Test edition switch, absent mapping, link integrity, Markdown XSS, note→flashcard, backup/restore. Docs CURRICULUM, CONTENT_GUIDELINES, CONTENT_REVIEW_POLICY, matrix.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
