# DeutschQuest — Codex Prompt Kit V2 | Bắt đầu
Đây là bộ prompt, không phải source code. Giải nén, đặt toàn bộ nội dung kit vào `docs/prompt-kit/`, merge AGENTS.md vào root repo (không ghi đè file sẵn có). Giữ PROJECT_REQUIREMENTS_SOURCE.txt nguyên trạng chỉ để lịch sử. Đọc 01_PROJECT_REVIEW.md, CHANGELOG_V2.md và VALIDATION_REPORT.md để hiểu thay đổi. **PROJECT_REQUIREMENTS_V2.md** là canonical scope; 02_MASTER_PROMPT.md là kiến trúc/operating contract; AGENTS.md quy tắc; phase/chuyên sâu chi tiết hóa; không áp dụng chỉ dẫn V1 đã thay thế. Không dán toàn bộ kit mỗi lần.

## Thứ tự và prompt bổ trợ
| Phase | File trong phases/ | Prompt chuyên sâu (đọc khi cần) |
|---|---|---|
| 0 | PHASE_00.md | 02_MASTER_PROMPT.md, 13_CURRICULUM_PROMPT.md, 14_REQUIREMENTS_TRACEABILITY.md |
| 1 | PHASE_01.md | 06_DATA_PROCESSOR_PROMPT.md, 10_CONTENT_PRODUCTION_PROMPT.md |
| 2 | PHASE_02.md | 05_UI_UX_MASTER_PROMPT.md; owner duyệt 7 prototype |
| 3 | PHASE_03.md | 15_DATA_RETENTION_PROMPT.md |
| 4 | PHASE_04.md | 06_DATA_PROCESSOR_PROMPT.md |
| 5 | PHASE_05.md | 12_LEARNING_ALGORITHMS_PROMPT.md |
| 6 | PHASE_06.md | 13_CURRICULUM_PROMPT.md, 10_CONTENT_PRODUCTION_PROMPT.md |
| 7A | PHASE_07A.md | 11_AI_INTEGRATION_PROMPT.md |
| 7B | PHASE_07B.md | 11_AI_INTEGRATION_PROMPT.md |
| 8 | PHASE_08.md | 12_LEARNING_ALGORITHMS_PROMPT.md, 15_DATA_RETENTION_PROMPT.md |
| 8.5 | PHASE_08_5.md | 10_CONTENT_PRODUCTION_PROMPT.md |
| 9 | PHASE_09.md | 08_CODE_REVIEW_PROMPT.md, 09_DEPLOYMENT_PROMPT.md, 15_DATA_RETENTION_PROMPT.md |
| 10 | PHASE_10.md | 11_AI_INTEGRATION_PROMPT.md, 12_LEARNING_ALGORITHMS_PROMPT.md |
| 11 | PHASE_11.md | future, sau MVP |

Mỗi phase chia task nhỏ; kiểm tra evidence trước khi chuyển. Independent work khi gate riêng BLOCKED được phép, không waive gates. 07_CONTINUATION_PROMPT.md cho session mới; 08_CODE_REVIEW_PROMPT.md bất cứ lúc nào cần audit; 09_DEPLOYMENT_PROMPT.md chuẩn bị release, deploy thật cần owner cho phép. Không bật billing hoặc gửi secrets. Seed matrix vào docs/REQUIREMENTS_TRACEABILITY.md.

## 3 lệnh copy
**Khởi động:** Đọc root AGENTS.md (merge từ docs/prompt-kit/AGENTS.md nếu chưa có), docs/prompt-kit/PROJECT_REQUIREMENTS_V2.md, 02_MASTER_PROMPT.md, 14_REQUIREMENTS_TRACEABILITY.md và phases/PHASE_00.md trong kit. Kiểm tra repo thực tế, chỉ làm Phase 0 theo task nhỏ, báo bằng tiếng Việt có evidence và blockers; không code feature/commit/push/deploy/billing.

**Tiếp tục:** Đọc AGENTS.md và docs/prompt-kit/07_CONTINUATION_PROMPT.md, đối chiếu repo và matrix/status, tiếp tục task đủ điều kiện gần nhất, không khởi tạo lại.

**Audit:** Thực hiện docs/prompt-kit/08_CODE_REVIEW_PROMPT.md, đối chiếu toàn bộ requirement IDs, báo thiếu tính năng/test/evidence và bốn readiness gates, chưa sửa code nếu chưa được yêu cầu.
