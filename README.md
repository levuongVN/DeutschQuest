# DeutschQuest — Personal German Learning PWA (A1–B2 · Ausbildung)

Ứng dụng web học tiếng Đức **offline-first, chi phí 0 VND** dành cho người Việt trưởng thành hướng tới du học nghề **Ausbildung tại Đức**.

## Trạng thái tổng thể (19/12/2026)
- **Phases 0–11 (Software-ready & Full Local Single-User Ready · Không cần đăng nhập):** **`DONE & VERIFIED`**
  - **Chế độ Local 1 người dùng mặc định (`VITE_REQUIRE_AUTH !== 'true'`):** Mở thẳng mọi màn hình kể cả `/settings`, lưu tiến độ bền vững trên IndexedDB cục bộ (`guest-local`) và xuất bản sao lưu JSON 1 chạm — không cần đăng nhập Firebase.
  - `.NET 10` Modular Monolith (`42/42` xUnit PASS, `0` vulnerable NuGet) + Docker non-root `$PORT` smoke PASS.
  - React 19 TypeScript strict + Vite PWA + Dexie IndexedDB v6 (`30/30` Vitest PASS, `28/28` Playwright E2E PASS Phases 4→11, `0` prod npm vulnerabilities).
- **Phase 8.5 Real A1 Content Bank (`a1-bank-v1.0.0`):** **`AUTOMATED QA PASS`** (`0` lỗi, chờ chủ dự án tự rà soát song ngữ) — **300 từ vựng A1** (**60 động từ**, 184 danh từ, 56 tính từ/khác; **15 chủ đề**), **15 bài ngữ pháp / 150 bài tập**, **300 câu luyện dịch 2 chiều** (`150 VI→DE` + `150 DE→VI`).
- **Cloud Hosted Firebase & Live Gemini Smoke (`A07`):** `BLOCKED` (chưa tạo cloud project hay nạp `GEMINI_API_KEY`; ưu tiên chạy local / Tailscale với `0 VND`).

## Các màn hình & tính năng chính
- `/` **Tổng quan (Dashboard):** Thống kê FSRS thật, Kế hoạch đề xuất `35/30/20/15` (0 AI), Custom Study Session (tạm dừng/tiếp tục qua reload).
- `/flashcards` **Thẻ từ vựng FSRS-5:** Hiệu ứng **3D Flip kiểu Todaii**, 7 chế độ học, nạp kho **300 từ A1 (15 chủ đề)**, quản lý bộ thẻ & nhập/xuất CSV/JSON.
- `/dictionary` **Từ điển Offline 3 tầng:** 2.066 mục từ + 6.081 hình thái + 470 câu Tatoeba (`p95 < 85ms` khi tắt mạng), ghi đè nghĩa cá nhân.
- `/grammar` **Thư viện Ngữ pháp A1–A2:** 15 bài ngữ pháp cốt lõi + 150 bài tập lưu tiến độ bền vững.
- `/translation` & `/mistakes` **Luyện dịch 2 chiều & Sổ lỗi sai:** 300 câu VI↔DE, word diff, biến thể cá nhân, 10 nhóm lỗi chuẩn, tùy chọn AI Gemini Free Tier.
- `/notebook` & `/content` **Sổ tay cá nhân & Quản lý Nội dung:** Safe Markdown (có bảng, chặn XSS), chuyển ghi chú → Flashcard, duyệt Draft→Reviewed→Published bất biến & giáo trình *Netzwerk neu* / B2 độc lập.
- `/ai-studio` **Trợ lý AI (10 Intents) & Phân tích câu:** Phân tích cụm từ Nominativ/Dativ/Akkusativ/V2/Partizip II, lưu sang Sổ tay & Flashcard.
- `/studio` **Nghe · Viết · Ausbildung Hub (Phase 10):** Luyện nghe chép chính tả (`de-DE` TTS + thanh umlaut), Writing Studio (3 đề viết + bộ đếm từ + bài mẫu), Checklist hồ sơ Ausbildung & phỏng vấn Vorstellungsgespräch.
- `/exam` **Kiểm tra trình độ & Luyện thi (Phase 11):** Placement Test ước lượng A1–B2 (ghi chú trung thực không phải bằng CEFR chính thức) & Thi thử Goethe/TELC/ÖSD bấm giờ lưu lịch sử cục bộ.
- `/map` & `/rewards` **Bản đồ hành trình & Cửa hàng Cáo Fritz:** 10 chặng Việt Nam → Đức chọn tự do, XP idempotent, Streak Freeze, Münzen ảo (0 tiền thật).
- `/settings` **Cài đặt & Sao lưu cục bộ:** Mở thẳng không cần login ở chế độ Local, tùy chỉnh mục tiêu/giao diện và xuất bản sao lưu JSON toàn bộ tiến độ.

## Chạy nhanh trên máy cục bộ / Tailscale
```bash
# Chạy bản Dev (Hot Reload)
cd frontend && npm run dev

# Hoặc chạy bản PWA cho máy Mac & điện thoại qua Tailscale
cd frontend && npm run build && npx vite preview --host 0.0.0.0 --port 4173
```

Xem báo cáo kiểm định phát hành đầy đủ tại [PHASE_09_RELEASE_AUDIT.md](reports/release/PHASE_09_RELEASE_AUDIT.md) và hướng dẫn vận hành tại [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
