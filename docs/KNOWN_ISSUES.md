# Rủi ro, Blocker & Giới hạn còn lại (Cập nhật Phase 3 · 18/12/2026)

| Loại | Mức độ / Trạng thái | Tác động & Cách xử lý |
|---|---|---|
| **External · Firebase Hosted & Live Google Auth** | **BLOCKED (chưa cấp tài khoản cloud)** | Phase 3 đã kiểm chứng đầy đủ trên Firebase Auth + Firestore Emulators (`Emulator-ready`). Chưa tạo project Firebase Hosted thật, chưa xác minh Google OAuth live và chưa bật billing (0 VND). Không giả lập kết quả live. |
| **External · Gemini Free Tier & Deploy Cloud** | **BLOCKED** | Chưa xác minh account/quota Gemini Free, Render Free, Cloudflare Pages Free. Chưa gọi Gemini thật (thuộc Phase 7A/7B) và chưa deploy cloud (thuộc Phase 9). |
| **Content · Alpha & Curriculum ISBN** | **BLOCKED (Content-ready)** | `0/300` từ A1 reviewed; 10 mục alpha vẫn ở trạng thái `Draft`; ấn bản & ISBN sách giáo khoa giữ nguyên `editionVerified: false` trong Settings Curriculum Contract (không bịa metadata). |
| **Data · Coverage 5 cặp form trên Alpha 1 MiB** | **GAP đã ghi nhận (0/5)** | S1/S2 hiện là mẫu 1 MiB đầu tệp; cơ chế form-index đã kiểm chứng trên 6.081 forms thật; cần tải dump đầy đủ S1/S2 CC BY-SA 4.0 khi mở rộng corpus ở giai đoạn dữ liệu sau. |
| **Security · Frontend dev-only npm audit advisories** | **LOW (Dev-only, 0 ảnh hưởng runtime)** | `npm audit --omit=dev` (toàn bộ production/runtime bundle) đạt **0 lỗ hổng**. Còn 15 cảnh báo ở công cụ dev-only (`vitest`/`tinypool` yêu cầu nâng major `vitest@5`, `typescript-eslint`, `workbox-build`/`glob`/`tar` chỉ chạy lúc build/test cục bộ). Theo dõi nâng cấp khi hệ sinh thái Vite/Vitest ổn định. |
| **Environment · Node v26.5.0 + Playwright CLI** | **WORKAROUND đã ổn định** | `npx playwright test` treo ở ESM `module.register()` trên Node 26; khắc phục ổn định bằng Node API scripts `frontend/e2e/run-playwright-audit.mjs` và `frontend/e2e/run-phase3-e2e.mjs`. |
| **Environment · Port 5080 cục bộ** | **Lưu ý môi trường máy** | Trên máy dev hiện tại cổng `5080` có tiến trình khác chiếm dụng; khi chạy E2E cục bộ dùng `ASPNETCORE_URLS=http://127.0.0.1:5088` (có thể đổi tùy ý qua `VITE_API_BASE_URL`). |
