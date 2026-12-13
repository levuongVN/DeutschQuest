# PHASE 4 — Dictionary, Search & Offline Packs

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Tra cứu Đức–Việt/Việt–Đức/Đức–Anh nhanh offline.

## Prerequisites
Phase 1 licensed pack and Phase 3 foundation; manifest schema stable.

## Scope
Dictionary UI, search index, pack lifecycle, personal overrides and quick lookup.

## Implementation Tasks
Download manifest and shards lazily, hash/validate, import staging Dexie, activate atomically; progress/cancel/retry; worker search exact/form/prefix/fuzzy, reverse gloss index; personal > core > extended display with provenance, word detail morphology/IPA/synonyms/examples; quick lookup component, save to learning deck contract, local personal edits sync; speech synthesis detection.

## Technical Requirements
NFC, correct case/umlaut, transliteration secondary; bound fuzzy/results, no full Firestore dictionary; version rollover/rollback, storage quota detection; no assumption all fields exist.

## Files/Modules
frontend/src/features/dictionary, offline/data-pack, worker, shared/word-lookup, backend customWords use cases, content manifests.

## Data Requirements
Actual licensed pack; missing fields shown honestly; forms gegangen/helfen etc verify against known data; no unreviewed grading.

## UI/UX Requirements
Search autocomplete, popup/side panel, article colors + labels, mobile sheet, attribution, offline pack size, unsupported TTS fallback.

## Acceptance Criteria
Search 5 specified form examples where sourced; personal override wins without modifying original; cold offline search after import, failed upgrade preserves old version; attribution visible; measurements on chosen device.

## Testing Checklist
Unit ranking/normalization/sense separation; Dexie migration and checksum tests; Playwright offline, pack interruption, corruption, quick lookup and save; measure p95 target <200ms warm on documented test hardware or report deviation.

## Definition of Done
Dictionary real package/search/UI tested; missing coverage reported, no fake translation completeness.

## Expected Output
Usable offline dictionary, data-pack lifecycle docs, benchmark report.

## Documentation Updates
DICTIONARY_PIPELINE, DATABASE_SCHEMA, API_SPECIFICATION, DESIGN_SYSTEM, FREE_TIER_BUDGET, TESTING, PROGRESS, TASKS, HANDOFF

## V2 tasks
P04-01 package import/integrity; P04-02 exact/form/VI search + fuzzy/umlaut; P04-03 dictionary UI, quick lookup shared drawer and personal overlay; P04-04 offline QA/benchmark. All review provenance visible and no unreviewed grading. Validate dictionary links from Grammar/Translation and future Analyzer, no broken IDs; independent non-UI work if approval waiting.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
