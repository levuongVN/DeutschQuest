# PHASE 0 — Discovery, Free Tier & Data Audit

Bạn là Codex triển khai đúng một phase của DeutschQuest. Đọc AGENTS.md, docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md và docs/REQUIREMENTS.md, PROGRESS/TASKS/HANDOFF/DECISIONS và kiểm tra repo/git diff trước. Giữ nguyên stack, 0 VND service fee, dữ liệu và quy tắc security; báo cáo bằng tiếng Việt. Không tự chuyển sang phase sau; nếu prerequisite chưa đạt, xử lý phần độc lập và báo blocker. Không tự ý deploy/commit/push/billing/xóa dữ liệu.

## Objective
Xác lập baseline có bằng chứng trước khi code sản phẩm.

## Prerequisites
Đặc tả gốc/Master Prompt; repo hiện có hoặc trống; network/data access nếu có.

## Scope
Chỉ discovery, audit và tài liệu; không provision billing, không triển khai feature.

## Implementation Tasks
Kiểm tra repo/git; xác minh phiên bản .NET/Node/SDK, Cloudflare/Render/Firebase/Gemini bằng official docs; kiểm tra model free/region/account và quota nếu có quyền; lập source registry tất cả 8 nguồn; tải dữ liệu được phép vào thư mục ignored, hash và profile schema/size/row/lemma/sense/coverage/language/license; kiểm tra mẫu nghĩa Schule, Bank và forms; ghi lộ trình, risks, ADR, schema/API/sync draft, cost model theo use case.

## Technical Requirements
Không suy diễn license từ tên repo; đánh dấu verified/unverified/blocked; không nhập dữ liệu vào app; giữ Spark; xác minh 25 MiB asset cap và cold start.

## Files/Modules
AGENTS.md, README.md, docs/*, data/raw/ (ignored), reports/data-audit/; optional script audit tạm.

## Data Requirements
Số liệu gốc là tham khảo; phân biệt raw rows, lemmas, forms, senses; ghi download URL/date/hash; không bịa nếu không tải được.

## UI/UX Requirements
Sơ đồ journeys A1, wireframe low fidelity nếu cần; chưa viết UI production.

## Acceptance Criteria
Có bảng 8 nguồn + license/reuse verdict; report thực tế hoặc blocker từng nguồn; bảng free tier có link/date và account status; roadmap, task IDs, ADR, risk register, budget baseline; user decisions rõ.

## Testing Checklist
Chạy audit scripts trên sample thực, kiểm checksum, kiểm count lặp lại; verify docs links; ghi NOT RUN nếu thiếu network.

## Definition of Done
Discovery gate đạt với nguồn bắt buộc hợp pháp và đủ dữ liệu cho alpha hoặc user phê duyệt nguồn thay thế; phần chưa xác minh được ghi blocked, không coi như đã kiểm.

## Expected Output
Data audit report + free-tier matrix + architecture decisions + plan Phase 1.

## Documentation Updates
PROJECT_OVERVIEW, REQUIREMENTS, TECH_STACK, ARCHITECTURE, FREE_TIER_BUDGET, DICTIONARY_PIPELINE, ROADMAP, DECISIONS, TASKS, PROGRESS, HANDOFF

## V2 discovery tasks
P00-01 repo, official free plan/account and source audit; P00-02 license/data quality and publisher edition/ISBN/metadata verification (see 13_CURRICULUM_PROMPT.md); P00-03 architecture ADR including retention epochs, event/FSRS and AI required implementation; P00-04 seed traceability + backlog and docs including all V2 docs named in Master. Identify pending user decisions (identity, edition, review, goals, consent, cloud permission). No actual website code; data audit scripts only as needed. Verify exact free account quotas or mark unknown; no invented counts. Record checks for all 8 V1 data sources. Gate: requirements traceability seeded with all V1/V2 IDs, dependencies and test plans, risk/decision log, phase 1 tasks, no fake audit. Docs CURRICULUM, DATA_RETENTION, LEARNING_ALGORITHMS, QUALITY_GATES, ACCEPTANCE_CRITERIA, REQUIREMENTS_TRACEABILITY.
## V2 task protocol
Read docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, root AGENTS.md, current traceability and status; select one or more small task IDs with prerequisites met. Update implementation/verification status, test IDs/evidence and handoff after each task. Follow canonical precedence; independent work may proceed when a separate gate is blocked, but never mark dependent gate passed. No unapproved commit/push/deploy/billing/cloud changes. Report error categories and actual evidence.

## Gate & final report
Ghi rõ PASS/FAIL/NOT RUN/BLOCKED theo tiêu chí, lệnh test thực chạy, kết quả đo được, file thay đổi, screenshot/artifact path nếu có, chi phí/security/data impact, giới hạn và next task. Cập nhật docs trước khi kết thúc. Chỉ đánh dấu Done khi có bằng chứng; không tự chuyển phase.
