# Sổ task

## Phase 0 · Discovery (DONE)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P00-01 / F01 | Kiểm repo/toolchain, nguồn, matrix Free Tier, tách quota tài khoản. [Budget](FREE_TIER_BUDGET.md) · [Môi trường](TECH_STACK.md) | PASS discovery công khai, BLOCKED kiểm account |
| P00-02 / F01,C01 | Audit 8 nguồn, dữ liệu thật và ISBN. [Registry](../reports/data-audit/README.md) · [Curriculum](CURRICULUM.md) | PASS discovery 10/10 cho chủ đề tự biên soạn. 0/10 reviewed. Edition thực học còn mở cho C01. [Phiếu đối chiếu 10 mục](../reports/data-audit/alpha-tu-gioi-thieu.md) |
| P00-03 / F01,Q04 | ADR, drafts API/schema/sync, retention, FSRS, AI bắt buộc, cost model. [Quyết định](DECISIONS.md) | PASS cho tài liệu thiết kế |
| P00-04 / Q04 | Seed ma trận, test IDs, backlog, trạng thái và handoff. [Traceability](REQUIREMENTS_TRACEABILITY.md) · [Kiểm chứng](TESTING.md) | PASS cho baseline |

## Phase 1 · DataProcessor & Dictionary Packages (DONE — Tool-ready & Source-ready; Content-ready tách riêng ở Phase 8.5)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P01-01 / D01 | CLI `.NET 10`, source registry, adapters streaming (JSONL/GZ/PART, JSON, CSV, XLSX, SQLite, Tatoeba BZ2, StarDict read-only), safe downloader, `audit` khớp 100% số đếm Phase 0. [Audit CLI](../reports/data-audit/dataprocessor-audit.md) | DONE · PASS |
| P01-02 / D02 | Staging SQLite offline (parameterized SQL), NFC, giữ nguyên hoa/umlaut (`Maße`≠`Masse`), tách homograph, liên kết forms, cổng bản quyền chặn S4/S5/S6/S8 xuất công khai, rerun không trùng. [PipelineService](../tools/DeutschQuest.DataProcessor/Services/PipelineService.cs) | DONE · PASS |
| P01-03 / D03 | Xuất gói tách theo giấy phép (`cc-by-sa-wiktionary`, `cc-by-tatoeba`), 4 chỉ mục (`exact`, `prefix`, `form`, `vi-reverse`), GZip xác định (0 diff giữa 2 lần chạy độc lập), shard 31–183 KiB (`< 25 MiB`), `manifest.json` SHA-256 + `LICENSE_NOTICES.md` + `verify-pack`. [Pipeline](DICTIONARY_PIPELINE.md) | DONE · PASS |
| P01-04 / Q02 | Schema nội dung + 6 lệnh `content audit|validate|coverage|duplicates|export|report`, máy trạng thái duyệt, tự hủy duyệt khi sửa, bất biến `Published`, kiểm trùng/thiếu đáp án/link hỏng/giấy phép, báo trung thực `0/300` A1 reviewed. [ContentQaService](../tools/DeutschQuest.DataProcessor/Services/ContentQaService.cs) | DONE · PASS (Content-ready BLOCKED theo thiết kế) |
| P01-1.1 / D01,D02,D03 | Gate Hardening theo external review: commit đủ 7 shard `.json.gz`, tăng cường `verify-pack` (GZip/count/canonical), `LexemeId` gắn `sourceId` + bất biến thứ tự import + 14 `conflicts`, đủ `FormIndexEntry`, kiểm SHA/bytes đủ 3 tệp S7 trước import, `SafeDownloader` redirect allowlist + bảo toàn snapshot, bounded batch `250`, tách `Fixture`/`RealSnapshot` 15/15 PASS (0 Skipped), báo trung thực 0/5 form trên alpha 1 MiB. [Quality Gates](QUALITY_GATES.md) | DONE · PASS (đề xuất đóng Gate 1 sau external review) |

## Phase 2 · UI/UX Design System & Interactive Prototype (P02-01..P02-03 DONE · P02-04 WAITING FOR OWNER UI APPROVAL)

| ID | Tiêu chí và bằng chứng | Trạng thái |
|---|---|---|
| P02-01 / U02 | Semantic tokens Light/Dark WCAG AA, `Be Vietnam Pro` self-hosted, mascot cáo Fritz 5 biểu cảm nguyên bản, AppShell responsive (desktop sidebar / tablet drawer / mobile bottom nav / Focus Mode / `Ctrl+K`). [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | DONE · PASS |
| P02-02 / U01 | 7 màn hình tương tác thật (`/`, `/map`, `/flashcards`, `/dictionary`, `/translation`, `/grammar`, `/result`), trạng thái Loading/Empty/Error/Offline, phân biệt rõ Prototype Fixtures vs Reviewed. [App.tsx](../frontend/src/App.tsx) | DONE · PASS |
| P02-03 / U01,U02 | Phase 2.1 Final Polish: ESLint `0E/0W`, `tsc --noEmit`, Vite code-split `0W`, `6/6` Vitest RTL (WCAG AA contrast + full ledgers), `34/34` Playwright (28 ảnh mới + 3 ảnh trước/sau, 0 overflow `360–1440px`, 0 `a>button`, mobile clearance, full Flashcards/Translation E2E, Dictionary & Grammar Drawer giữ draft, focus restoration). [SCREENSHOT_INDEX.md](../reports/ui-prototype/SCREENSHOT_INDEX.md) | DONE · PASS |
| P02-04 / U01 | Chủ dự án review 28 ảnh & prototype tương tác, ký duyệt hướng giao diện tổng thể trước khi sang UI Phase 3+ | **WAITING FOR OWNER UI APPROVAL** |

[Chi tiết Phase 2](prompt-kit/phases/PHASE_02.md).
