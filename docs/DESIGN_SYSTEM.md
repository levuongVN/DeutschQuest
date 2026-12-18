# DeutschQuest Design System & Interactive Prototype (Phase 2)

- **Định hướng thẩm mỹ:** Adventure Journal kết hợp Modern Learning Studio cho người Việt trưởng thành học tiếng Đức A1–B2 hướng tới du học nghề Ausbildung. Không clone Duolingo, không lạm dụng gradient/glassmorphism, nhiều khoảng thở, một CTA chính nổi bật trên mỗi màn hình.
- **Trạng thái Gate 2 (`P02-04`):** **WAITING FOR OWNER UI APPROVAL** (chưa triển khai UI phụ thuộc ở Phase 3+ cho đến khi chủ dự án duyệt).

## 1. Semantic Tokens (Light & Dark thiết kế riêng)
Nguồn chuẩn: [frontend/src/styles/tokens.css](../frontend/src/styles/tokens.css).

| Token | Light Mode | Dark Mode (Midnight Studio) | Ghi chú WCAG AA |
|---|---|---|---|
| `--bg-canvas` | `#F5F9FC` | `#0D1520` | Giấy sáng lạnh / nền học đêm dịu mắt |
| `--bg-surface` | `#FFFFFF` | `#142030` | Card nổi 1px border, shadow mềm |
| `--text-primary` | `#1B2A3B` | `#EAF1F8` | Tương phản `> 13:1` |
| `--text-secondary` | `#485E74` | `#A2B6CA` | Tương phản `> 6.5:1` |
| `--brand-primary` / `--brand-on-primary` | `#0B8768` / `#FFFFFF` | `#26CF9F` / `#06241C` | Đạt `>= 4.5:1` (không đặt chữ trắng lên mint sáng) |
| `--brand-fox` | `#D95D1E` | `#FF9452` | Điểm nhấn cáo Fritz |
| `--brand-reward` | `#946200` trên `#FEF6DC` | `#FFD43B` trên `#352B11` | Nhãn XP/thưởng rõ nét |
| `--brand-error` | `#C42535` | `#FF7A85` | Lỗi rõ ràng, luôn kèm biểu tượng + chữ |

**Nhãn mạo từ (ArticlePill — không bao giờ chỉ dựa vào màu):**
- `der · đực` (xanh dương) · `die · cái` (đỏ hồng) · `das · trung` (xanh ngọc) · `Pl. · số nhiều` (tím).

## 2. Typography & Iconography
- **Font chữ:** `Be Vietnam Pro` (OFL-1.1, self-hosted WOFF2 qua `@fontsource/be-vietnam-pro`, chạy 100% offline, đủ toàn bộ dấu tiếng Việt và `ä ö ü Ä Ö Ü ß`).
- **Biểu tượng:** `lucide-react` nhất quán, không dùng emoji thay thế icon điều khiển.

## 3. Mascot cáo Fritz nguyên bản (5 biểu cảm)
- Nguồn: [frontend/src/assets/mascot/FritzMascot.tsx](../frontend/src/assets/mascot/FritzMascot.tsx) (SVG nguyên bản do dự án thiết kế, không sao chép tài sản bản quyền).
- 5 trạng thái đồng nhất hình khối và khăn choàng mint: `idle`, `happy`, `encouragement`, `celebration`, `sleeping`.

## 4. Bản đồ 7 Route tương tác (Prototype)
| Route | Màn hình | Tương tác đã kiểm chứng |
|---|---|---|
| `/` | Dashboard | Đánh dấu nhiệm vụ hằng ngày (+XP mẫu), xem thành thạo kỹ năng, mở nhanh Flashcards/Translation/Map |
| `/map` | Learning Map | Bản đồ SVG 9 chặng (Việt Nam → 8 thành phố Đức → Ausbildung) trên desktop, timeline dọc trên mobile, chọn chặng tự do |
| `/flashcards` | Vocabulary Flashcard | Lật thẻ (`Space`/click), phát âm `de-DE` (Web Speech API + fallback IPA), đánh giá `Again/Hard/Good/Easy` (`1–4`) → chuyển `/result` |
| `/dictionary` | Dictionary | Tìm kiếm trực tiếp (`DE-VI`, `VI-DE`, `DE-EN`), mạo từ, IPA, hình thái, provenance/review status, lưu thẻ mẫu, thông tin gói Alpha Phase 1 |
| `/translation` | Translation Practice | Nhập câu tiếng Đức, thanh chèn `ä ö ü Ä Ö Ü ß` đúng vị trí con trỏ, gợi ý 3 nấc, ngăn kéo tra từ giữ nguyên bản nháp, chấm tất định 3 trạng thái (`Đúng`/`Cần xem lại`/`Chưa khớp`), thông báo trung thực AI tắt ở Prototype |
| `/grammar` | Grammar Detail | Chọn 3 chủ điểm mẫu, công thức, bảng responsive, ví dụ song ngữ, lỗi người Việt hay gặp, bookmark, bài tập kiểm tra nhanh |
| `/result` | Lesson Result | Fritz `celebration`/`encouragement`, tổng hợp độ chính xác/XP/thời gian, danh sách lỗi cần ôn, nút luyện lại & tiếp tục hành trình |

## 5. Khả năng tiếp cận, Trạng thái & Responsive
- Desktop sidebar (`244px` tại `1280–1440px`), tablet drawer (`768px`), mobile bottom nav 5 mục (`360–390px`), `Focus Mode` ẩn chrome phụ.
- Phím tắt `Ctrl/Cmd+K` mở Command Palette, `Esc` đóng hộp thoại, skip-to-content link, `aria-live="polite"`, nút tối thiểu `44px`, tôn trọng `prefers-reduced-motion: reduce`.
- Bộ chọn trạng thái UI tích hợp sẵn trên header prototype để kiểm duyệt trực tiếp: `Bình thường`, `Loading` (skeleton), `Empty` (Fritz `sleeping` + CTA), `Error` (Fritz `encouragement` + Retry), `Offline` (banner ngoại tuyến).
- **Thư viện 28 ảnh chụp Playwright thật:** [SCREENSHOT_INDEX.md](../reports/ui-prototype/SCREENSHOT_INDEX.md).
