# PHASE 1 — DataProcessor & Dictionary Packages

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Xây pipeline offline tái lập, có license và chất lượng đo được.

## Prerequisites
Phase 0 gate; nguồn được phép; .NET 10 toolchain.

## Scope
CLI và dữ liệu tĩnh; chưa tạo app UI.

## Implementation Tasks
Tạo .NET Console DeutschQuest.DataProcessor; commands audit/download/import/normalize/merge/validate/export/report; adapters SQLite/JSONL/JSON/CSV/XLSX, StarDict nếu được phê duyệt; streaming gzip, NFC; staging SQLite; deterministic ID, homograph/sense, forms linkage, provenance, dedup; reviewed core seed; export shards/index/manifest SHA-256; report rejects/coverage/sample; build reproducible và license notices.

## Technical Requirements
Atomic writes; deterministic ordering; safe download allowlist/timeout/size cap; parameterized SQL; no raw git; cap shard <25 MiB; preserve licenses separately; version migration mapping.

## Files/Modules
tools/DeutschQuest.DataProcessor/, content/, scripts/, reports/data-audit/, tests, package manifest.

## Data Requirements
3 layers; Extended target 50–100k lemmas if feasible; 300 core reviewed MVP target separate; imported senses never answer keys. 7k long-term. Missing fields nullable, never invent.

## UI/UX Requirements
CLI progress, error messages Vietnamese understandable; UI import schema sample only.

## Acceptance Criteria
Run twice same input => stable IDs and checksum canonical output; real audit counts and samples; licensed pack only; 5 form lookup examples present if source permits; missing gloss status; rejected data report; no raw tracked.

## Testing Checklist
Unit normalization, homographs, umlaut, malformed/duplicate source, interrupted download, deterministic output; integration real sample; verify checksum and size; review sample with bilingual QA.

## Definition of Done
Pipeline runs end-to-end on approved data; report actual counts; reviewed core shortfall documented independently.

## Expected Output
CLI help/runbook, packages, manifest, source/license ledger, QA report.

## Documentation Updates
DICTIONARY_PIPELINE, DATABASE_SCHEMA, TECH_STACK, FREE_TIER_BUDGET, TESTING, PROGRESS, TASKS, DECISIONS, HANDOFF

## V2 content pipeline tasks
P01-01 source adapters/audit; P01-02 normalization and provenance; P01-03 versioned packages/index/checksum; P01-04 content audit schema, duplicate/link/answer checks and reviewer metadata hooks for Phase 8.5. Read 06_DATA_PROCESSOR_PROMPT.md and 10_CONTENT_PRODUCTION_PROMPT.md. Do not count imported/AI generated data as reviewed. Preserve all corpus targets but distinguish pipeline done vs Content-ready. Test reviewed state transitions and duplicate lemma/form, broken reference and license gate.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
