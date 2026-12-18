# DeutschQuest Design System & Interactive Prototype (Phase 2)

- **Định hướng thẩm mỹ:** Adventure Journal kết hợp Modern Learning Studio cho người Việt trưởng thành học tiếng Đức A1–B2 hướng tới du học nghề Ausbildung. Không clone Duolingo, không lạm dụng gradient/glassmorphism, nhiều khoảng thở, một CTA chính nổi bật trên mỗi màn hình.
- **Trạng thái Gate 2 (`P02-04`):** **OWNER-APPROVED (Chủ dự án đã chính thức duyệt ngày 18/12/2026)**. Không thiết kế lại 7 màn hình cốt lõi đã duyệt; Phase 3 giữ nguyên Design System và mở rộng nhất quán các trạng thái Auth, Settings, Sync, Conflict, Offline, Cold-start và Backup/Restore.

## 1. Semantic Tokens (Light & Dark thiết kế riêng)
Nguồn chuẩn: [frontend/src/styles/tokens.css](../frontend/src/styles/tokens.css).

| Token | Light Mode | Dark Mode (Midnight Studio) | Ghi chú WCAG AA |
|---|---|---|---|
| `--bg-canvas` | `#F5F9FC` | `#0D1520` | Giấy sáng lạnh / nền học đêm dịu mắt |
| `--bg-surface` | `#FFFFFF` | `#142030` | Card nổi 1px border, shadow mềm |
| `--text-primary` | `#1B2A3B` | `#EAF1F8` | Tương phản `> 13:1` |
| `--text-secondary` | `#485E74` | `#A2B6CA` | Tương phản `> 6.5:1` |
| `--brand-primary` / `--brand-on-primary` | `#09795D` / `#FFFFFF` | `#29D4A4` / `#05221A` | Đã kiểm toán học `5.35:1` (Light) và `10.7:1` (Dark), vượt chuẩn WCAG AA `>= 4.5:1` |
| `--brand-fox` / `--brand-fox-ink` | `#C95216` / `#8C3408` | `#FF9554` / `#FFBA8E` | Điểm nhấn cáo Fritz (`6.7:1` Light) |
| `--brand-reward` | `#7D5000` trên `#FEF6DC` | `#FFD646` trên `#332910` | Nhãn XP/thưởng (`6.4:1` Light) |
| `--brand-error` | `#BA1F2F` | `#FF808A` | Lỗi rõ ràng, luôn kèm biểu tượng + chữ |

**Nhãn mạo từ (ArticlePill — không bao giờ chỉ dựa vào màu):**
- `der · đực` (xanh dương) · `die · cái` (đỏ hồng) · `das · trung` (xanh ngọc) · `Pl. · số nhiều` (tím).

## 2. Typography & Iconography
- **Font chữ:** `Be Vietnam Pro` (OFL-1.1, self-hosted WOFF2 qua `@fontsource/be-vietnam-pro`, chạy 100% offline, đủ toàn bộ dấu tiếng Việt và `ä ö ü Ä Ö Ü ß`).
- **Biểu tượng:** `lucide-react` nhất quán, không dùng emoji thay thế icon điều khiển.

## 3. Mascot cáo Fritz nguyên bản (5 biểu cảm)
- Nguồn: [frontend/src/assets/mascot/FritzMascot.tsx](../frontend/src/assets/mascot/FritzMascot.tsx) (SVG nguyên bản do dự án thiết kế, không sao chép tài sản bản quyền).
- 5 trạng thái đồng nhất hình khối và khăn choàng mint: `idle`, `happy`, `encouragement`, `celebration`, `sleeping`.

## 4. Kiến trúc shadcn/ui & Bản đồ 7 Route tương tác (Phase 2.1 Final Polish)
- **Chuẩn hóa shadcn/ui:** cấu hình [frontend/components.json](../frontend/components.json), dùng `class-variance-authority` + `@radix-ui/react-slot` ([button.tsx](../frontend/src/components/ui/button.tsx) với `asChild`, loại bỏ 100% `<Link><Button>` lồng nhau) và `@radix-ui/react-dialog` ([sheet.tsx](../frontend/src/components/ui/sheet.tsx) cho focus trap, `Escape` và focus restoration chuẩn WAI-ARIA trên mọi dialog/drawer).

| Route | Màn hình | Tương tác đã kiểm chứng |
|---|---|---|
| `/` | Dashboard | Editorial Adventure Hero + Study Rhythm Ribbon, đánh dấu nhiệm vụ (+XP), mức độ sẵn sàng theo kỹ năng, mở nhanh Flashcards/Translation/Map |
| `/map` | Learning Map | Bản đồ SVG Adventure Journal 9 chặng với la bàn, đường đồng mức, landmark kiến trúc Đức đặc trưng từng thành phố và biểu tượng Fritz; mobile timeline dọc; chọn chặng tự do |
| `/flashcards` | Vocabulary Flashcard | Lật thẻ mượt (`Space`/click), phát âm `de-DE` (fallback IPA), ghi nhận sổ rating từng thẻ (`Again/Hard/Good/Easy`) bảo toàn đủ mọi thẻ `Again`/`Hard` sang `/result` |
| `/dictionary` | Dictionary | Tìm kiếm 3 chiều (`DE-VI`, `VI-DE`, `DE-EN`), mạo từ kèm chữ, IPA, hình thái, lưu thẻ, và **Mobile Quick Detail Sheet** mở ngay khi chạm từ trên điện thoại |
| `/translation` | Translation Practice | Thanh chèn `ä ö ü Ä Ö Ü ß` đúng vị trí con trỏ, gợi ý 3 nấc, **Dictionary Drawer + Grammar Drawer ngay trong bài** giữ nguyên bản nháp/gợi ý/tiến độ, ghi nhận sổ chấm từng câu (`Đúng`/`Cần xem lại`/`Chưa khớp`) tổng hợp chính xác sang `/result` |
| `/grammar` | Grammar Detail | 3 chủ điểm mẫu, công thức, bảng responsive, ví dụ song ngữ, lỗi người Việt hay gặp, bookmark, bài tập kiểm tra nhanh |
| `/result` | Lesson Result | Fritz `celebration`/`encouragement`, tổng hợp chính xác số câu đúng/cần xem lại/cần ôn lại, danh sách đầy đủ mục sai/khó và nút luyện lại đúng nguồn phiên |

## 5. Khả năng tiếp cận, Trạng thái & Responsive
- Desktop sidebar (`244px` tại `1280–1440px`), tablet drawer (`768px`), mobile bottom nav 5 mục (`360–390px`), `Focus Mode` ẩn chrome phụ.
- Phím tắt `Ctrl/Cmd+K` mở Command Palette, `Esc` đóng hộp thoại, skip-to-content link, `aria-live="polite"`, nút tối thiểu `44px`, tôn trọng `prefers-reduced-motion: reduce`.
- Bộ chọn trạng thái UI tích hợp sẵn trên header prototype để kiểm duyệt trực tiếp: `Bình thường`, `Loading` (skeleton), `Empty` (Fritz `sleeping` + CTA), `Error` (Fritz `encouragement` + Retry), `Offline` (banner ngoại tuyến).
- **Thư viện 28 ảnh chụp Playwright thật (Phase 2.1):** [SCREENSHOT_INDEX.md](../reports/ui-prototype/SCREENSHOT_INDEX.md).

## 6. Mở rộng Phase 3 (Auth, Settings, Sync, Conflict & Backup/Restore — 18/12/2026)
- **Khắc phục 2 lỗi nhỏ còn lại từ Phase 2.1:**
  1. `TranslationPage`: chỉnh sửa đáp án hoặc chèn ký tự `ä ö ü ß` sau khi chấm lập tức hủy kết quả cũ và yêu cầu chấm lại trước khi chuyển câu.
  2. `sheet.tsx`: khôi phục focus chính xác về nút mở cho cả Dictionary Drawer và Grammar Drawer khi đóng bằng `Escape` hoặc nút đóng.
- **Màn hình & trạng thái mới (dùng đúng tokens Light/Dark WCAG AA, `FritzMascot`, 44px touch targets):**
  - `/login` (`LoginPage`): Google Sign-in, form Firebase Auth Emulator (chỉ hiện khi `VITE_USE_AUTH_EMULATOR=true`), trạng thái Loading, **403 Access Denied**, **401 Session Expired** (bảo toàn outbox).
  - `/settings` (`SettingsPage`, `ProtectedRoute`): Hồ sơ & tùy chọn thật (RHF + Zod), đồng bộ Theme `Light/Dark/System`, Curriculum Contract ghi trung thực `editionVerified: false`, trạng thái đồng bộ & retention 180 ngày, **Conflict Review** song song bản cục bộ vs máy chủ, **Backup Export JSON (SHA-256)**, **Restore Dry-run Preview** + xác nhận tường minh, **Safe Logout Warning** khi còn pending outbox.
  - `AppShell`: liên kết Cài đặt & Đồng bộ, huy hiệu trạng thái sync/pending, **Cold-start Notice** (>2.5s) và banner offline thật.
- **Thư viện 13 ảnh chụp Playwright thật (Phase 3):** [SCREENSHOT_INDEX.md](../reports/ui-phase3/SCREENSHOT_INDEX.md).
