# Sổ task

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P00-01 / F01 | Kiểm repo/toolchain, nguồn, matrix Free Tier, tách quota tài khoản. [Budget](FREE_TIER_BUDGET.md) · [Môi trường](TECH_STACK.md) | PASS discovery công khai, BLOCKED kiểm account |
| P00-02 / F01,C01 | Audit 8 nguồn, dữ liệu thật và ISBN. [Registry](../reports/data-audit/README.md) · [Curriculum](CURRICULUM.md) | PASS discovery 10/10 cho chủ đề tự biên soạn. 0/10 reviewed. Edition thực học còn mở cho C01. [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md) |
| P00-03 / F01,Q04 | ADR, drafts API/schema/sync, retention, FSRS, AI bắt buộc, cost model. [Quyết định](DECISIONS.md) | PASS cho tài liệu thiết kế |
| P00-04 / Q04 | Seed ma trận, test IDs, backlog, trạng thái và handoff. [Traceability](REQUIREMENTS_TRACEABILITY.md) · [Kiểm chứng](TESTING.md) | PASS cho baseline |

## Phase 1 · chỉ là kế hoạch

| Task | Phụ thuộc | Nghiệm thu dự kiến |
|---|---|---|
| P01-01 · adapters/audit | Gate 0, snapshot hợp lệ, SDK .NET 10 | CLI streaming, đếm và checksum đối chiếu báo cáo |
| P01-02 · chuẩn hóa/provenance | P01-01 | NFC, form/lemma, homograph và license tách biệt, rerun không trùng |
| P01-03 · export/index | P01-02 | Hai lần chạy cùng checksum, shard <25 MiB, manifest có attribution |
| P01-04 · QA schema | P01-02 | Phát hiện trùng, thiếu đáp án, link hỏng và thiếu reviewer |

Cả bốn task P01 đều NOT STARTED. [Chi tiết](prompt-kit/phases/PHASE_01.md).
