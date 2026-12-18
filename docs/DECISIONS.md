# Nhật ký quyết định · 13/12/2026

| ADR | Quyết định và lý do | Hệ quả và cách kiểm |
|---|---|---|
| 001 · Chi phí | Giữ nguyên stack V2, Spark và Free, model cấu hình được. Dịch vụ chỉ dùng khi xác nhận đủ điều kiện. | Lưu evidence hạn mức công khai riêng với quota tài khoản. Không có paid fallback. |
| 002 · Nội dung | Tách public packs từng license/version, dữ liệu cá nhân chỉ qua API. Phạm vi quyền của S4–S6 chưa đủ để phân phối. | Stage pack, kiểm hash và đổi phiên bản active nguyên tử. Không lấy gloss chưa duyệt làm đáp án. |
| 003 · Sync và retention | Operation ID bất biến, receipt + entity + change trong transaction. Compaction dùng epoch và watermark. | Kiểm mất ACK, retry sau compact, stale delete, xung đột khi offline lâu. |
| 004 · Event và FSRS | Append-only theo eventId, riêng theo skill, lịch canonical server. Sự kiện đồng thời trên cùng thẻ cần thứ tự tái lập theo thời gian đã kiểm và eventId, recompute theo phiên bản. | Test hai thiết bị ôn cùng thẻ, duplicate, clock skew, replay; phần thưởng khóa theo eventId + reward type. |
| 005 · Gemini | Hai phase 7A/7B phải có provider thật, backend và UI, kể cả khi runtime bị khóa vì quota hoặc thiếu consent. | Test double chỉ chứng minh phần mềm, live smoke của tài khoản free riêng. |
| 006 · Curriculum | ID từ/skill độc lập edition. Chỉ ánh xạ chương có metadata được đối chiếu. | Đổi edition không làm mất lịch sử. B2 tự biên soạn. |

Đây là quyết định thiết kế trong phạm vi stack đã chốt. Chưa có triển khai hay phê duyệt ngoại lệ.

**007 · Alpha tự biên soạn.** Chủ dự án chọn “Tự giới thiệu” cho 10 mục của P00-02. Đánh giá độ phủ theo mục tiêu hội thoại của chủ đề. Lưu bằng chứng riêng cho từng mục, tiếp tục chờ chủ dự án duyệt nội dung.

**008 · Pin dependency an toàn & GZip xác định (Phase 1, 18/12/2026).** Chọn `Microsoft.Data.Sqlite.Core 10.0.5` + `SQLitePCLRaw.bundle_e_sqlite3 3.0.2` (tránh GHSA-2m69-gcr7-jv3q trên 2.1.11) và `SharpCompress 0.48.0` (tránh GHSA-6c8g-7p36-r338 trên 0.39.0). Đọc `.xlsx` bằng `ZipArchive` + `XmlReader` có giới hạn bytes/rows/cells và cấm DTD/macro để tránh thêm thư viện ngoài. Chuẩn hóa header GZip (MTIME=0, OS=0x03) để hai lần chạy export trên cùng đầu vào luôn cho cùng byte và SHA-256. Lưu manifest + `LICENSE_NOTICES.md` trong `content/packages/v0.1.0-alpha/`, giữ binary shard và staging SQLite trong `data/staging/` (gitignored).

**009 · Design System, Self-hosted Font & Playwright Runner trên Node 26 (Phase 2, 18/12/2026).** Dùng `Be Vietnam Pro` self-hosted qua `@fontsource/be-vietnam-pro` (OFL-1.1) để hoạt động 100% offline, đủ dấu tiếng Việt và umlaut/ß tiếng Đức, 0 VND. Mascot cáo Fritz vẽ vector nguyên bản 5 tư thế (`FritzMascot.tsx`). Trên Node v26.5.0, CLI `npx playwright test` v1.52 bị treo ở ESM loader `module.register()`, vì vậy `npm run test:e2e` chạy trực tiếp API `chromium` của `@playwright/test` (`frontend/e2e/run-playwright-audit.mjs`) với kiểm tra assertion đầy đủ 30/30 và ảnh chụp thật trên `vite preview`.

**010 · Phê duyệt UI Phase 2.1 & Kiến trúc Full-Stack Emulator-Ready Phase 3 (18/12/2026).**
- Ghi nhận chủ dự án phê duyệt chính thức giao diện Phase 2.1 (`P02-04`) ngày 18/12/2026; giữ nguyên 7 màn học prototype và chỉ mở rộng nhất quán các màn Auth (`/login`, `AccessDenied`, `SessionExpired`) và Settings (`/settings` qua `ProtectedRoute`).
- Backend `.NET 10` Modular Monolith tích hợp chung `DeutschQuest.slnx` với `DataProcessor`; pin `Microsoft.OpenApi 2.7.5` (khắc phục GHSA-v5pm-xwqc-g5wc -> 0 advisory NuGet); bổ sung middleware kiểm giới hạn payload `256 KiB` (`413`) song song với Kestrel để hoạt động nhất quán cả trong TestServer/proxy; Production fail-closed khi `AllowEmulator=true` hoặc thiếu `AllowedUids`/`ProjectId`.
- `firestore.rules` soạn qua subagent chuyên trách `firestore-rules-author` với mặc định từ chối toàn bộ client trực tiếp (`allow read, write: if false`) và kiểm chứng trực tiếp bằng HTTP `403` trên Firestore Emulator.
- Frontend nâng cấp toàn bộ runtime dependencies (`axios 1.19.1`, `firebase 13.5.1`, `react-router-dom 7.18.8`, `zod 4.6.7`, `@hookform/resolvers 5.2.2`) đạt `0` lỗ hổng khi kiểm `npm audit --omit=dev`; `vite-plugin-pwa` đặt `NetworkOnly` bắt buộc cho `/api/**` và mọi host Firebase Auth/Firestore.
- Trong Phase 3 chưa tạo Firebase Hosted project thật, chưa kích hoạt billing, giữ trạng thái `Live Google Auth / Hosted Firestore: BLOCKED` cho đến khi chủ dự án chỉ định project và cấp quyền ở phase phù hợp.
