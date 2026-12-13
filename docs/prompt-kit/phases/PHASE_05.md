# PHASE 5 — Vocabulary & FSRS Smart Review

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Học từ bằng nhiều chế độ và lịch ôn đúng, đồng bộ an toàn.

## Prerequisites
Phases 3–4; reviewed vocab; choose verified FSRS library/version or documented reference implementation.

## Scope
Decks/words CRUD, import/export, flashcards and exercise modes, FSRS review, due queue.

## Implementation Tasks
Deck CRUD/favorite/search/filter/notes; import CSV/XLSX/JSON with preview/dedup/validation; export; implement flashcard, MCQ, typing, Artikel, plural, conjugation, matching, listening if voice, cloze, sentence practice where reviewed answer exists; FSRS 4 ratings per word+skill, due/review history, parameters/version, canonical replay; offline session and event outbox; progress metrics.

## Technical Requirements
No fabricated morphology answer; score mode-specific; separate meaning/spelling/article/plural/listening/usage skills; UTC scheduling/timezone display, stable event IDs, review transaction and concurrent policy; no duplicate FSRS implementation unless parity tested.

## Files/Modules
features/vocabulary, review, backend Application/Domain Review, Infrastructure repositories, tests, import templates.

## Data Requirements
Reviewed core and user-entered explicit study sets; import data status separate; MVP 300/50 targets tracked.

## UI/UX Requirements
Flashcard flip, feedback, Again/Hard/Good/Easy, progress, keyboard, optional audio, due vs new, empty state.

## Acceptance Criteria
Deck CRUD and real review persist; same event retry not double count; per-skill cards distinct; due dates verified against reference fixtures; offline reviews sync; unsupported modes honestly disabled with reason.

## Testing Checklist
xUnit golden FSRS vectors, deterministic/replay/concurrency/timezone/DST; import invalid file; RTL modes; Playwright deck→practice→rating→reload/offline sync.

## Definition of Done
Review core workflow and supported modes complete; content gaps and optional TTS clearly noted, no unverified grading.

## Expected Output
Vocabulary and review implementation, import template, scheduler test evidence.

## Documentation Updates
DATABASE_SCHEMA, API_SPECIFICATION, ARCHITECTURE, FREE_TIER_BUDGET, DESIGN_SYSTEM, TESTING, PROGRESS, TASKS, HANDOFF

## V2 ExerciseGenerator and evidence tasks
P05-01 deck/study modes; P05-02 FSRS; P05-03 ExerciseGenerator; P05-04 immutable LearningEvent contract/skill tracking; P05-05 offline tests. Read 12_LEARNING_ALGORITHMS_PROMPT.md. Generate flashcard, bidirectional MCQ, article, plural, spelling, listening if available, matching, cloze, conjugation Präsens/Präteritum, haben/sein, Partizip II, verified required case/prepositions and sentence use. Only reviewed applicable input, no guessed forms; valid distinct distractors from same POS/level, exclude synonymous/accepted variants, assert single-choice uniqueness, skip insufficient pool. Difficulty rules, seed reproducible stable order, generationVersion, contentVersion, avoid repeats per session; events route to FSRS/Mistake Book. Test Apfel and verbs, missing plural/aux, ambiguity, seed determinism, no AI calls. Track meaning/spelling/article/plural/conjugation/listening/sentence individually, unavailable skill unassessed. Define events now for Phase 8 engines. Docs EXERCISE_GENERATOR, LEARNING_ALGORITHMS and matrix.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
