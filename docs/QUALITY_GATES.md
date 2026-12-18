# Quality Gates và tiêu chí nghiệm thu

Tài liệu chung cho QUALITY_GATES và ACCEPTANCE_CRITERIA.

## Gate 0 · Discovery (13/12/2026) — PASS

| Tiêu chí Phase 0 | Kết quả | Bằng chứng |
|---|---|---|
| Repo thật, bootstrap đúng kit, stack giữ nguyên | PASS | [Toolchain](TECH_STACK.md), [kiểm tra](TESTING.md) |
| Tám nguồn có phạm vi, điều kiện quyền và verdict; số đo có checksum hoặc lý do miễn | PASS | [Registry](../reports/data-audit/README.md) |
| Có evidence theo từng mục tiêu alpha cho ít nhất một nguồn hợp pháp đủ dùng | PASS | 10/10 mục tự biên soạn có nghĩa, hình thái, nguồn tái sử dụng. [Phiếu đối chiếu](../reports/data-audit/alpha-tu-gioi-thieu.md) |
| Free Tier theo công bố, account status ghi rõ | PASS matrix / BLOCKED account | [Budget](FREE_TIER_BUDGET.md) |
| ADR, dự toán, metadata NXB, backlog/ma trận, test plan | PASS | [Tasks](TASKS.md), [Curriculum](CURRICULUM.md) |

## Gate 1 · DataProcessor & Dictionary Packages (Phase 1.1 · 18/12/2026) — PASS (Tool-ready & Alpha Package-ready; Full Corpus Expansion tách riêng)

| Tiêu chí Phase 1 / 1.1 | Trạng thái | Bằng chứng đo được |
|---|---|---|
| Đủ 7 shard/index + manifest + `LICENSE_NOTICES.md` đã kiểm chứng có mặt trong repo | **PASS** | [cc-by-sa-wiktionary](../content/packages/v0.1.0-alpha/cc-by-sa-wiktionary/manifest.json) (6 shards, 536.845 B) + [cc-by-tatoeba](../content/packages/v0.1.0-alpha/cc-by-tatoeba/manifest.json) (1 shard, 41.017 B); tổng 577.862 B (`< 25 MiB`/shard). `verify-pack` kiểm SHA-256, bytes nén, GZip integrity, bytes giải nén, JSON, exact `RecordCount`, `CanonicalContentSha256` và `LICENSE_NOTICES.md`: `valid: true, errors: []`. |
| Homograph xuyên nguồn, bảo toàn provenance & bất biến thứ tự import | **PASS** | `LexemeId` gắn `sourceId`; S1/S2/S3 không gộp ngầm (`2.066` lexemes thay vì `2.036`); 14 xung đột xuyên nguồn ghi rõ (`conflicts`); 3 lần chạy (`Run 1`, `Run 2`, `Run 3` đảo thứ tự `S7→S3→S2→S1`) cho `0 diff` trên cả 2 manifest. |
| Export form đủ schema (`lexemeId`, `formNfc`, `features`, `sourceId`, `rank`) | **PASS** | Kiểm chứng trực tiếp trong `indexes/form.json.gz` (6.081 forms) và unit/real-snapshot tests. |
| Source integrity trước import (gồm đủ 3 file Tatoeba) & SafeDownloader hardened | **PASS** | Kiểm `expectedSha256` + `expectedBytes` trước import (từ chối và yêu cầu `audit` mới nếu lệch); `SafeDownloader` kiểm HTTPS, từng hop redirect theo allowlist, timeout tổng thể, size cap, SHA-256 trước khi atomic move, không ghi đè snapshot hợp lệ khi lỗi. |
| CLI đầy đủ 9 lệnh (`audit`, `download`, `import`, `normalize`, `merge`, `validate`, `export`, `verify-pack`, `report`) + `content ...` & bounded batch | **PASS** | `BatchSize=250`, peak managed RAM 3.8–13.8 MiB trên snapshot alpha, S4/S5/S6/S8 giữ quarantine nghiêm ngặt. |
| Kiểm thử phân loại rõ Fixture vs RealSnapshot, 0 test skip ngầm | **PASS (15/15)** | 13 Fixture + 2 RealSnapshot, **0 Failed, 0 Skipped** ([TESTING.md](TESTING.md)). |
| 5 cặp tra cứu form (`gegangen→gehen`, `geholfen→helfen`, `Bücher→Buch`, `Kindern→Kind`, `besser→gut`) | **GAP ĐƯỢC GHI NHẬN TRUNG THỰC (0/5 trên snapshot alpha)** | S1/S2 hiện là mẫu 1 MiB đầu tệp và S3 `viwiktionary` không chứa 5 lemma này; **không tự chế dữ liệu**. Cơ chế form-index đã kiểm chứng trên 6.081 forms thật; sẽ phủ đủ khi chạy lại trên dump đầy đủ S1/S2 CC BY-SA 4.0. |

## Tổng hợp 4 Readiness Gates toàn dự án
1. **Tool / Pipeline-ready (Gate 1):** **PASS** (đề xuất đóng Gate 1 sau external review; giới hạn alpha snapshot được tách rõ với mở rộng corpus đầy đủ).
2. **UI-approved (Phase 2):** **NOT STARTED** (chưa triển khai Phase 2 theo yêu cầu dừng chờ review).
3. **Content-ready (Phase 8.5):** **BLOCKED** (`0/300` từ A1 reviewed; 10 mục alpha ở trạng thái `Draft`).
4. **Integration / Live-ready (Phase 3/7A/7B/9):** **BLOCKED** (chưa xác minh Firebase project/UID allowlist, quota Gemini free và consent AI).
