# Quality Gates và tiêu chí nghiệm thu

Tài liệu chung cho QUALITY_GATES và ACCEPTANCE_CRITERIA.

| Tiêu chí Phase 0 | Kết quả | Bằng chứng |
|---|---|---|
| Repo thật, bootstrap đúng kit, stack giữ nguyên | PASS | [Toolchain](TECH_STACK.md), [kiểm tra](TESTING.md) |
| Tám nguồn có phạm vi, điều kiện quyền và verdict; số đo có checksum hoặc lý do miễn | PASS | [Registry](../reports/data-audit/README.md) |
| Có evidence theo từng mục tiêu alpha cho ít nhất một nguồn hợp pháp đủ dùng, hoặc chủ dự án duyệt nguồn thay | PASS | Chủ dự án chọn chủ đề tự biên soạn. Đủ 10/10 mục có nghĩa, hình thái và nguồn có quyền tái sử dụng. [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md). |
| Free Tier theo công bố, account status ghi rõ | PASS cho matrix, BLOCKED cho xác minh account | [Budget](FREE_TIER_BUDGET.md) |
| ADR, dự toán, metadata NXB, backlog/ma trận, test plan | PASS cho discovery | [Tasks](TASKS.md), [Curriculum](CURRICULUM.md) |

**Quyết định dừng: PASS tại Gate 0 cho discovery.** Cả 10 mục đang chờ duyệt nội dung. Các việc còn mở nằm trong [handoff](HANDOFF.md). Kết quả build/E2E là NOT RUN vì chưa có feature. Software-ready và Content-ready chưa đạt. Integration-ready chưa đạt và live verification bị chặn. Production-ready chưa đạt. Các phase sau vẫn giữ gate UI cần owner duyệt, QA 8.5 với số thực, live Gemini và quyền release.
