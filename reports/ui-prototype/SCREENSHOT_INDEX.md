# Screenshot Index — Phase 2 UI Prototype (`P02-03`)

- **Ngày chụp:** 18/12/2026
- **Trình duyệt thực thi:** Playwright Chromium (`159.0.8154.6`)
- **Tổng số ảnh:** **28 ảnh thật** (7 màn hình × 2 viewport × 2 theme)
- **Kiểm tra responsive bổ sung:** 0 lỗi tràn ngang (`scrollWidth <= clientWidth`) tại `360px`, `390px`, `768px` (tablet), `1280px` và `1440px` trên toàn bộ 7 route.
- **Kiểm tra trực quan & tinh chỉnh đã áp dụng:**
  - Chuyển mobile bottom nav sang `sticky bottom-0` và rút gọn nhãn `15/20 phút` không bị xuống 2 dòng trên `390px`.
  - Tăng chiều cao `viewBox` SVG bản đồ hành trình (`1100×340`) và nới khoảng cách nhãn trên các node `Köln`, `Hamburg`, `Đích đến`, `Việt Nam` để không chạm viền tròn/khung.
  - Xác nhận hiển thị đầy đủ dấu tiếng Việt và umlaut/ß tiếng Đức (`Be Vietnam Pro` self-hosted WOFF2), độ tương phản WCAG AA trên cả Light và Dark Mode.

| # | Màn hình | Route | Viewport | Theme | Tệp ảnh |
|---:|---|---|---|---|---|
| 1 | Dashboard | `/` | Desktop `1280×800` | Light | [01-dashboard-desktop-light.png](screenshots/01-dashboard-desktop-light.png) |
| 2 | Dashboard | `/` | Desktop `1280×800` | Dark | [01-dashboard-desktop-dark.png](screenshots/01-dashboard-desktop-dark.png) |
| 3 | Dashboard | `/` | Mobile `390×844` | Light | [01-dashboard-mobile-light.png](screenshots/01-dashboard-mobile-light.png) |
| 4 | Dashboard | `/` | Mobile `390×844` | Dark | [01-dashboard-mobile-dark.png](screenshots/01-dashboard-mobile-dark.png) |
| 5 | Learning Map | `/map` | Desktop `1280×800` | Light | [02-learning-map-desktop-light.png](screenshots/02-learning-map-desktop-light.png) |
| 6 | Learning Map | `/map` | Desktop `1280×800` | Dark | [02-learning-map-desktop-dark.png](screenshots/02-learning-map-desktop-dark.png) |
| 7 | Learning Map | `/map` | Mobile `390×844` | Light | [02-learning-map-mobile-light.png](screenshots/02-learning-map-mobile-light.png) |
| 8 | Learning Map | `/map` | Mobile `390×844` | Dark | [02-learning-map-mobile-dark.png](screenshots/02-learning-map-mobile-dark.png) |
| 9 | Vocabulary Flashcard | `/flashcards` | Desktop `1280×800` | Light | [03-flashcards-desktop-light.png](screenshots/03-flashcards-desktop-light.png) |
| 10 | Vocabulary Flashcard | `/flashcards` | Desktop `1280×800` | Dark | [03-flashcards-desktop-dark.png](screenshots/03-flashcards-desktop-dark.png) |
| 11 | Vocabulary Flashcard | `/flashcards` | Mobile `390×844` | Light | [03-flashcards-mobile-light.png](screenshots/03-flashcards-mobile-light.png) |
| 12 | Vocabulary Flashcard | `/flashcards` | Mobile `390×844` | Dark | [03-flashcards-mobile-dark.png](screenshots/03-flashcards-mobile-dark.png) |
| 13 | Dictionary | `/dictionary` | Desktop `1280×800` | Light | [04-dictionary-desktop-light.png](screenshots/04-dictionary-desktop-light.png) |
| 14 | Dictionary | `/dictionary` | Desktop `1280×800` | Dark | [04-dictionary-desktop-dark.png](screenshots/04-dictionary-desktop-dark.png) |
| 15 | Dictionary | `/dictionary` | Mobile `390×844` | Light | [04-dictionary-mobile-light.png](screenshots/04-dictionary-mobile-light.png) |
| 16 | Dictionary | `/dictionary` | Mobile `390×844` | Dark | [04-dictionary-mobile-dark.png](screenshots/04-dictionary-mobile-dark.png) |
| 17 | Translation Practice | `/translation` | Desktop `1280×800` | Light | [05-translation-desktop-light.png](screenshots/05-translation-desktop-light.png) |
| 18 | Translation Practice | `/translation` | Desktop `1280×800` | Dark | [05-translation-desktop-dark.png](screenshots/05-translation-desktop-dark.png) |
| 19 | Translation Practice | `/translation` | Mobile `390×844` | Light | [05-translation-mobile-light.png](screenshots/05-translation-mobile-light.png) |
| 20 | Translation Practice | `/translation` | Mobile `390×844` | Dark | [05-translation-mobile-dark.png](screenshots/05-translation-mobile-dark.png) |
| 21 | Grammar Detail | `/grammar` | Desktop `1280×800` | Light | [06-grammar-desktop-light.png](screenshots/06-grammar-desktop-light.png) |
| 22 | Grammar Detail | `/grammar` | Desktop `1280×800` | Dark | [06-grammar-desktop-dark.png](screenshots/06-grammar-desktop-dark.png) |
| 23 | Grammar Detail | `/grammar` | Mobile `390×844` | Light | [06-grammar-mobile-light.png](screenshots/06-grammar-mobile-light.png) |
| 24 | Grammar Detail | `/grammar` | Mobile `390×844` | Dark | [06-grammar-mobile-dark.png](screenshots/06-grammar-mobile-dark.png) |
| 25 | Lesson Result | `/result` | Desktop `1280×800` | Light | [07-lesson-result-desktop-light.png](screenshots/07-lesson-result-desktop-light.png) |
| 26 | Lesson Result | `/result` | Desktop `1280×800` | Dark | [07-lesson-result-desktop-dark.png](screenshots/07-lesson-result-desktop-dark.png) |
| 27 | Lesson Result | `/result` | Mobile `390×844` | Light | [07-lesson-result-mobile-light.png](screenshots/07-lesson-result-mobile-light.png) |
| 28 | Lesson Result | `/result` | Mobile `390×844` | Dark | [07-lesson-result-mobile-dark.png](screenshots/07-lesson-result-mobile-dark.png) |
