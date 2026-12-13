# DeutschQuest — Đặc tả sản phẩm V2 (canonical)
## Quy tắc ưu tiên và phạm vi V2
Tôn trọng chỉ dẫn hệ thống và yêu cầu trực tiếp mới nhất của chủ dự án; mọi thay đổi lớn cần xác nhận và ADR. Trong bộ kit, PROJECT_REQUIREMENTS_V2.md là đặc tả sản phẩm có thẩm quyền; AGENTS.md là quy tắc thao tác/gate bắt buộc, 02_MASTER_PROMPT.md là hợp đồng kiến trúc; prompt phase và chuyên sâu chi tiết hóa, không được hạ chuẩn. 14_REQUIREMENTS_TRACEABILITY.md là sổ theo dõi, không thay thế yêu cầu. PROJECT_REQUIREMENTS_SOURCE.txt chỉ là lịch sử V1, không áp dụng chỉ dẫn đã thay thế. Nếu phát hiện xung đột, giữ yêu cầu V2 và gate nghiêm hơn, ghi DECISIONS và sửa tài liệu liên quan; nếu không thể suy ra thì báo chủ dự án. Tất cả đường dẫn tài liệu kit mặc định ở docs/prompt-kit/ (AGENTS.md được merge vào root). Đọc tài liệu theo task, không nạp toàn bộ mọi lần.

## Phạm vi giữ nguyên từ V1, đã cập nhật roadmap
1. THÔNG TIN DỰ ÁN
============================================================

Tên dự án dự kiến: DeutschQuest.

Slogan: Dein Abenteuer nach Deutschland.

Loại dự án:
Website học tập và hỗ trợ học tiếng Đức cá nhân hóa từ A1 đến B2.

Thông tin người sử dụng:
- Người Việt Nam đang học tiếng Đức.
- Đang học theo giáo trình Netzwerk neu.
- Có định hướng du học nghề tại Đức (Ausbildung).
- Sử dụng website chủ yếu cho mục đích cá nhân.
- Muốn tự bổ sung kiến thức trong quá trình học.
- Muốn luyện tập hằng ngày trên máy tính và điện thoại.

Mục tiêu:
- Học từ vựng tiếng Đức.
- Tra cứu từ điển Đức – Việt.
- Học và tra cứu kiến thức ngữ pháp.
- Luyện dịch câu tiếng Việt sang tiếng Đức.
- Luyện dịch tiếng Đức sang tiếng Việt.
- Nhận phản hồi và giải thích lỗi sai bằng AI.
- Ôn tập thông minh theo khả năng ghi nhớ.
- Cá nhân hóa nội dung dựa trên lịch sử học tập.
- Chuẩn bị tiếng Đức phục vụ du học nghề và sinh sống tại Đức.
- Tạo cảm giác vui vẻ và có động lực khi học mỗi ngày.

Yêu cầu quan trọng nhất:
TOÀN BỘ HỆ THỐNG PHẢI CÓ KHẢ NĂNG VẬN HÀNH VỚI CHI PHÍ
DỊCH VỤ 0 VNĐ/THÁNG TRONG HẠN MỨC FREE TIER.

Không tự ý sử dụng dịch vụ bắt buộc trả phí.
Không phụ thuộc vào các chương trình dùng thử có thời hạn.
Không tự động chuyển sang dịch vụ trả phí khi hết quota.

============================================================
2. TECHNOLOGY STACK BẮT BUỘC
============================================================

Frontend:
- ReactJS.
- TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui.
- React Router.
- TanStack Query.
- Zustand.
- Axios.
- React Hook Form.
- Zod.
- Motion.
- Recharts.
- Lucide React.
- Sonner.
- React Markdown.
- Dexie.js và IndexedDB.
- PWA.

Backend:
- ASP.NET Core Web API .NET 10 LTS.
- Firebase Admin SDK.
- Google.Cloud.Firestore.
- FluentValidation.
- Serilog.
- OpenAPI.
- Docker.
- xUnit.

Database:
- Firebase Cloud Firestore Spark Plan.

Authentication:
- Firebase Authentication.
- Google Sign-in.
- Có khả năng giới hạn tài khoản được truy cập.

Hosting dự kiến:
- Frontend: Cloudflare Pages Free.
- Backend: Render Free thông qua Docker.
- Database: Firebase Firestore Spark.
- Source Code: GitHub.
- Domain: Subdomain miễn phí.
- HTTPS miễn phí.

AI:
- Google Gemini Developer API Free Tier.
- Có khả năng thay đổi model bằng configuration.
- Ollama Local là phương án dự phòng tùy chọn.
- Hệ thống vẫn hoạt động được khi không có AI.

Công cụ xử lý dữ liệu:
- Xây dựng riêng một .NET Console Application.
- Tên dự kiến DeutschQuest.DataProcessor.

Không sử dụng:
- Supabase.
- PostgreSQL làm database backend.
- Firebase Blaze Plan.
- Firebase Cloud Storage nếu yêu cầu Billing.
- VPS trả phí.
- API dịch thuật trả phí.
- API AI bắt buộc trả phí.

Cho phép SQLite phục vụ xử lý dữ liệu từ điển offline.

Hãy yêu cầu Codex kiểm tra tài liệu chính thức và khả năng tương
thích của các phiên bản thư viện trước khi cài đặt.

============================================================
3. KIẾN TRÚC HỆ THỐNG
============================================================

Sử dụng Modular Monolith.

Dự kiến tổ chức repository:

DeutschQuest/
├── frontend/
├── backend/
│   ├── DeutschQuest.Api/
│   ├── DeutschQuest.Application/
│   ├── DeutschQuest.Domain/
│   ├── DeutschQuest.Infrastructure/
│   └── DeutschQuest.Tests/
├── tools/
│   └── DeutschQuest.DataProcessor/
├── content/
├── docs/
├── scripts/
└── README.md

Phân chia trách nhiệm:

ReactJS:
- UI/UX.
- Tương tác người dùng.
- Quản lý trạng thái.
- Tra cứu từ điển offline.
- Học tập offline.
- Phát âm.
- Đồng bộ dữ liệu.

.NET Web API:
- Xử lý nghiệp vụ.
- Xác thực Firebase ID Token.
- Quản lý dữ liệu cá nhân.
- Chấm bài tập.
- Thuật toán FSRS.
- Phân tích lỗi sai.
- Cá nhân hóa nội dung.
- Tích hợp AI.
- Quản lý giới hạn sử dụng AI.

Firestore:
- Chỉ ưu tiên lưu dữ liệu động và dữ liệu cá nhân.

IndexedDB:
- Lưu từ điển.
- Cache bài học.
- Cache ngữ pháp.
- Cache bài tập.
- Hỗ trợ học offline.
- Hàng đợi đồng bộ dữ liệu khi mất mạng.

DataProcessor:
- Thu thập và xử lý dữ liệu từ điển.
- Chuẩn hóa dữ liệu.
- Xuất các gói dữ liệu tĩnh.
- Quản lý phiên bản dữ liệu.

Yêu cầu thiết kế cơ chế đồng bộ offline-first, chống ghi trùng,
xử lý xung đột, versioning và phục hồi khi mất kết nối.

Không over-engineering hoặc triển khai microservices không cần thiết.

============================================================
4. KẾ HOẠCH XÂY DỰNG BỘ TỪ ĐIỂN
============================================================

Đây là một trong những phần quan trọng nhất của dự án.

Các nguồn dữ liệu đã nghiên cứu:

1. Kaikki German Dictionary
https://kaikki.org/dictionary/German/index.html

Có khoảng 353.033 dạng từ tiếng Đức tại thời điểm khảo sát.

Dùng để khai thác:
- Từ gốc.
- Loại từ.
- Mạo từ.
- Số nhiều.
- Dạng biến đổi.
- Chia động từ.
- IPA.
- Nghĩa tiếng Anh.
- Từ đồng nghĩa, trái nghĩa.
- Câu ví dụ.

2. German Wiktionary Raw Data
https://kaikki.org/dewiktionary/rawdata.html

3. Vietnamese Wiktionary Raw Data
https://kaikki.org/viwiktionary/rawdata.html

4. Database Đức – Việt SQLite
https://github.com/tecxmate/vnme-data

Link tải:
https://github.com/tecxmate/vnme-data/releases/download/v1.0.0/vn_de_dictionary.db

Bộ dữ liệu đã được tải và kiểm tra thực tế ở giai đoạn nghiên cứu.

Kết quả:
- Khoảng 15 MB.
- 54.153 bản ghi trong bảng words.
- 55.600 bản ghi trong bảng meanings.
- 42.252 mục từ Đức riêng biệt.
- 11.917 mục từ Việt riêng biệt.
- Có ba bảng chính words, meanings, sources.

Lưu ý quan trọng:
Chất lượng dữ liệu tiếng Việt không đồng đều.
Một số từ thiếu nghĩa, dịch sai ngữ cảnh hoặc lẫn nghĩa tiếng Anh.
Ví dụ Schule có thể lẫn nghĩa đàn cá do dịch qua tiếng Anh.

Không sử dụng nguyên bộ dữ liệu này làm đáp án chính thức.
Chỉ sử dụng làm nguồn tham khảo và bổ sung nghĩa sau kiểm duyệt.

5. StarDict Đức – Việt
https://sourceforge.net/projects/ovdp/files/Stardict/German/

Khoảng 43.680 mục từ.
Nhiều khả năng có chung nguồn gốc với bộ SQLite.
Chỉ dùng để đối chiếu khi cần.

6. Grundwortschatz
https://huggingface.co/datasets/cstr/grundwortschatz-voc-de

Khoảng 10.450 từ gốc tiếng Đức.
Dùng để tham khảo từ thông dụng, tần suất và dữ liệu bổ sung.

7. Tatoeba
https://tatoeba.org/en/downloads

Khảo sát để lấy câu ví dụ và cặp câu song ngữ Đức – Việt.

8. Goethe-Institut
https://www.goethe.de/

Tham khảo chương trình từ vựng và cấu trúc trình độ.

Yêu cầu:
- Codex phải kiểm chứng lại nguồn dữ liệu thực tế.
- Không giả định dữ liệu có đầy đủ mọi trường.
- Kiểm tra giấy phép, attribution và quyền phân phối lại.
- Không sao chép trái phép nội dung giáo trình.
- Không sử dụng dữ liệu chưa kiểm duyệt để tự động chấm bài.
- Không giả lập nội dung rồi tuyên bố đã nhập dữ liệu thật.
- Lưu thông tin nguồn cho từng mục từ và từng nghĩa khi cần.
- Không tự ý commit dữ liệu thô dung lượng lớn vào Git.

============================================================
5. XÂY DỰNG 3 LỚP TỪ ĐIỂN
============================================================

Lớp 1: Extended Dictionary

- Từ điển tra cứu mở rộng.
- Mục tiêu 50.000–100.000 từ gốc nếu dữ liệu đáp ứng.
- Hỗ trợ hàng trăm nghìn dạng biến đổi.
- Có thể thiếu nghĩa tiếng Việt ở một số mục.
- Ưu tiên phục vụ tra cứu offline.

Lớp 2: Core Vocabulary

- Bộ từ vựng được chuẩn hóa và kiểm duyệt.
- Mục tiêu dài hạn 7.000 từ.

Phân bổ dự kiến:
- A1: 800 từ.
- A2: 1.200 từ mới.
- B1: 2.000 từ mới.
- B2: 3.000 từ mới.

Mỗi mục từ cần có các trường thích hợp:
- ID ổn định.
- Lemma.
- PartOfSpeech.
- Article.
- Gender.
- Plural.
- IPA.
- Vietnamese meanings.
- English meanings.
- German definitions.
- CEFR level.
- Topic.
- Kapitel.
- Example sentences.
- Translations.
- Conjugations.
- Declensions.
- Required case.
- Prepositions.
- Auxiliary verb.
- Präteritum.
- Partizip II.
- Comparative.
- Superlative.
- Synonyms.
- Antonyms.
- Source.
- Review status.

Lớp 3: Personal Dictionary

- Từ tự thêm.
- Nghĩa cá nhân.
- Ghi chú.
- Ví dụ tự tạo.
- Cập nhật nội dung từ giáo viên.
- Bộ từ theo Kapitel.
- Lưu trữ trên Firebase Firestore.

Thứ tự ưu tiên tra cứu:
Personal Dictionary > Core Vocabulary > Extended Dictionary.

============================================================
6. YÊU CẦU DATA PROCESSOR
============================================================

Xây dựng DeutschQuest.DataProcessor bằng .NET Console
Application, có thể chạy độc lập.

Các chức năng:
- Download dữ liệu nguồn.
- Import SQLite, JSONL, JSON, CSV, Excel.
- Đọc StarDict khi cần.
- Xử lý dữ liệu lớn theo streaming.
- Lọc tiếng Đức.
- Normalize Unicode.
- Chuẩn hóa cấu trúc.
- Loại bỏ dữ liệu trùng lặp.
- Hợp nhất nhiều nguồn.
- Phân biệt các từ đồng hình khác nghĩa.
- Liên kết dạng biến đổi về từ gốc.
- Phát hiện từ thiếu nghĩa tiếng Việt.
- Phát hiện từ thiếu mạo từ.
- Phát hiện dữ liệu lỗi.
- Tạo báo cáo chất lượng dữ liệu.
- Xây dựng chỉ mục tìm kiếm.
- Nén dữ liệu.
- Xuất từng gói dữ liệu nhỏ.
- Versioning.
- Manifest và checksum.
- Quản lý nguồn và giấy phép.
- Có khả năng chạy lại mà không tạo dữ liệu trùng.

Hãy yêu cầu Codex thực hiện Data Audit đầu tiên và xuất báo cáo
thực tế trước khi quyết định sử dụng dữ liệu cho website.

============================================================
7. CHỨC NĂNG CHÍNH CỦA WEBSITE
============================================================

MODULE 01: AUTHENTICATION

- Google Login bằng Firebase.
- Giới hạn tài khoản cá nhân.
- Hồ sơ người dùng.
- Trình độ hiện tại.
- Mục tiêu học tập.
- Cài đặt cá nhân.
- Backup và restore dữ liệu.
- Logout.

MODULE 02: DASHBOARD

- Lời chào cá nhân hóa.
- Mascot đồng hành.
- Kế hoạch hôm nay.
- Daily Quest.
- XP.
- Streak.
- Số từ đã thuộc.
- Từ đến hạn ôn tập.
- Số câu đã dịch.
- Tỷ lệ chính xác.
- Kiến thức còn yếu.
- Biểu đồ hoạt động.
- Tiến độ A1 đến B2.
- Continue Learning.
- Đề xuất bài học tiếp theo.

MODULE 03: LEARNING ROADMAP

Bám sát giáo trình Netzwerk neu A1, A2, B1.

B2 sẽ được xây dựng theo chương trình bổ sung phù hợp.

Chia theo:
- A1.1.
- A1.2.
- A2.1.
- A2.2.
- B1.1.
- B1.2.
- B2.1.
- B2.2.

Mỗi Kapitel bao gồm:
- Wortschatz.
- Grammatik.
- Übersetzen.
- Hören.
- Sprechen.
- Übungen.
- Kapiteltest.
- Ghi chú cá nhân.
- Lỗi sai.
- Tiến độ.

Cho phép học tự do và học theo giáo trình trên lớp.
Không bắt buộc mở khóa bài học tuần tự.

MODULE 04: DICTIONARY

- Tra cứu Đức → Việt.
- Tra cứu Việt → Đức.
- Tra cứu Đức → Anh.
- Tra cứu nhanh khi click vào bất kỳ từ tiếng Đức nào trên web.
- Hiển thị popup hoặc side panel.
- Fuzzy Search.
- Autocomplete.
- Hỗ trợ ae, oe, ue, ss.
- Hỗ trợ viết sai chính tả.
- Nhận diện từ biến đổi.
- Phát âm.
- IPA.
- Ví dụ song ngữ.
- Chia động từ.
- Mạo từ và số nhiều.
- Từ đồng nghĩa, trái nghĩa.
- Lưu từ vào bộ học.
- Chỉnh sửa nghĩa cá nhân.

Ví dụ:
gegangen → gehen.
geholfen → helfen.
Bücher → Buch.
Kindern → Kind.
besser → gut.

MODULE 05: VOCABULARY

Quản lý bộ từ:
- Tạo, sửa, xóa bộ từ.
- Import Excel, CSV, JSON.
- Export.
- Favorite.
- Filter.
- Search.
- Ghi chú.
- Phân loại theo trình độ, chủ đề, Kapitel.

Chế độ học:
- Flashcard.
- Multiple Choice.
- Typing.
- Artikel Quiz.
- Plural Quiz.
- Conjugation.
- Matching.
- Listening.
- Fill in the blank.
- Sentence Practice.

MODULE 06: GRAMMAR

Xây dựng thư viện kiến thức ngữ pháp từ A1 đến B2.

Bao gồm các kiến thức như:
- Nominativ.
- Akkusativ.
- Dativ.
- Genitiv.
- Artikel.
- Personalpronomen.
- Possessivartikel.
- Präsens.
- Perfekt.
- Präteritum.
- Plusquamperfekt.
- Futur I và Futur II.
- Modalverben.
- Trennbare Verben.
- Wechselpräpositionen.
- Reflexive Verben.
- Adjektivdeklination.
- Nebensätze.
- Relativsätze.
- Passiv.
- Konjunktiv I và II.
- Infinitiv mit zu.
- Komparativ và Superlativ.
- Các chủ điểm ngữ pháp cần thiết khác.

Mỗi bài có:
- Khái niệm.
- Công thức.
- Cách sử dụng.
- Bảng biến đổi.
- Ví dụ song ngữ.
- Ngoại lệ.
- Lỗi thường gặp.
- Bài tập.
- Câu luyện dịch liên quan.
- Ghi chú.
- Bookmark.

Có thể tra cứu ngữ pháp ngay trong khi đang làm bài tập bằng
Side Panel mà không mất tiến độ.

MODULE 07: TRANSLATION PRACTICE

Đây là chức năng trọng tâm của dự án.

- Việt → Đức.
- Đức → Việt.
- Theo trình độ.
- Theo chủ đề.
- Theo Kapitel.
- Theo ngữ pháp.
- Theo từ đang học.
- Theo lỗi sai.
- Ngẫu nhiên.
- Chế độ kiểm tra.
- Nhiều đáp án hợp lệ.
- Gợi ý nhiều cấp độ.
- Highlight sự khác biệt.
- Giải thích lỗi sai.
- Lưu lịch sử.
- Liên kết kiến thức liên quan.
- Cho phép thêm đáp án hợp lệ cá nhân.

Thiết kế hệ thống chấm bài nhiều tầng:
1. So sánh đáp án hợp lệ có sẵn.
2. Phân tích sự khác biệt.
3. Áp dụng quy tắc ngữ pháp có thể xác định chắc chắn.
4. AI đánh giá các câu dịch tự do.
5. Tự đối chiếu nếu không đủ cơ sở kết luận.

Không đánh dấu sai chỉ vì câu trả lời khác đáp án mẫu.

MODULE 08: SMART REVIEW

Sử dụng FSRS - Free Spaced Repetition Scheduler.

Các mức đánh giá:
- Again.
- Hard.
- Good.
- Easy.

Quản lý riêng từng kỹ năng:
- Nhớ nghĩa.
- Chính tả.
- Mạo từ.
- Số nhiều.
- Nghe.
- Sử dụng trong câu.

Lưu lịch sử ôn tập, thời điểm ôn tiếp theo và trạng thái ghi nhớ.

MODULE 09: MISTAKE BOOK

Phân loại lỗi:
- ARTICLE.
- CASE.
- CONJUGATION.
- WORD_ORDER.
- SPELLING.
- TENSE.
- PREPOSITION.
- VOCABULARY.
- CAPITALIZATION.
- MISSING_WORD.

Cho phép:
- Xem lại lỗi.
- Xem giải thích.
- Luyện lại.
- Filter theo nhóm lỗi.
- Theo dõi mức độ cải thiện.
- Đề xuất bài học dựa trên điểm yếu.

MODULE 10: CONTENT MANAGER

Tôi muốn tự bổ sung nội dung mà không cần sửa code.

- CRUD từ vựng.
- CRUD bộ từ.
- CRUD ngữ pháp bằng Markdown.
- CRUD câu luyện dịch.
- Nhiều đáp án hợp lệ.
- Thêm gợi ý.
- Thêm giải thích.
- Tạo Kapitel.
- Import/Export.
- Preview nội dung.
- Quản lý trạng thái kiểm duyệt.

MODULE 11: GAMIFICATION

- XP.
- Level.
- Streak.
- Daily Quest.
- Weekly Quest.
- Achievement.
- Huy hiệu.
- Tiền ảo Münzen.
- Vật phẩm.
- Mascot.
- Trang phục.
- Cửa hàng vật phẩm.
- Streak Freeze.
- Animation khi trả lời đúng hoặc hoàn thành nhiệm vụ.

Không có nạp tiền, quảng cáo hoặc giới hạn mạng sống khiến người
dùng không thể tiếp tục học.

MODULE 12: AI ASSISTANT

- Chấm dịch tự do.
- Giải thích lỗi bằng tiếng Việt.
- Đưa ra cách diễn đạt tự nhiên.
- Phân tích cấu trúc câu.
- Giải thích sự khác biệt giữa các từ.
- Sinh bài tập theo kiến thức.
- AI Learning Assistant và Sentence Analyzer bắt buộc MVP (Phase 7B); email/hội thoại/phỏng vấn mở rộng Phase 10.
- Chấm email.
- Hội thoại tiếng Đức.
- Phỏng vấn Ausbildung giả lập.

MODULE 13: LISTENING

- Web Speech API.
- Nghe từ.
- Nghe câu.
- Dictation.
- Điền từ còn thiếu.
- Điều chỉnh tốc độ.
- Replay.
- Transcript.
- Chọn giọng đọc de-DE nếu thiết bị hỗ trợ.
- Hỗ trợ audio cá nhân.

MODULE 14: WRITING

- Viết tin nhắn.
- Viết email.
- Viết thư.
- Viết bài nghị luận.
- Bộ đếm số từ.
- Timer.
- Draft.
- Gợi ý từ vựng.
- Bài mẫu.
- Chấm bài bằng AI nếu có quota.
- Lịch sử chỉnh sửa.

MODULE 15: AUSBILDUNG

Tiếng Đức phục vụ cuộc sống tại Đức:
- Sân bay.
- Nhà ga.
- Thuê nhà.
- Đăng ký cư trú.
- Khám bệnh.
- Siêu thị.
- Ngân hàng.
- Phương tiện công cộng.
- Giao tiếp điện thoại.
- Cơ quan hành chính.

Chuẩn bị học nghề:
- Lebenslauf.
- Bewerbung.
- Anschreiben.
- Vorstellungsgespräch.
- Giới thiệu bản thân.
- Phỏng vấn.
- Viết email doanh nghiệp.
- Giao tiếp trong môi trường làm việc.

Thiết kế có thể mở rộng cho các chuyên ngành Ausbildung khi
người dùng xác định ngành nghề cụ thể.

============================================================
8. AI FREE TIER
============================================================

Yêu cầu tích hợp Google Gemini Developer API Free Tier ngay trong
MVP cho chức năng chấm dịch và giải thích lỗi.

Các yêu cầu kỹ thuật:
- API Key chỉ lưu trong Backend.
- Không hardcode API Key.
- Không hardcode model.
- Cấu hình qua environment variables.
- AI Provider abstraction.
- Có thể thay đổi model hoặc provider. Gemini provider thật bắt buộc MVP, chỉ bật/tắt và live availability là tùy chọn.
- Cache kết quả.
- Rate limiting.
- Daily usage limit.
- Token budget.
- Timeout.
- Cancellation.
- Retry có kiểm soát.
- Structured JSON response.
- Validate output của AI.
- Không tự động chuyển sang API trả phí.
- Không gọi AI cho những bài tập có thể tự chấm.
- Không gửi dữ liệu nhạy cảm tới AI.
- Có trạng thái hiển thị khi hết quota.
- Website vẫn học được khi AI ngừng hoạt động.

Hãy yêu cầu Codex kiểm tra tài liệu Gemini chính thức tại thời
điểm triển khai, lựa chọn model Free Tier phù hợp và không tự
bịa hạn mức API.

Ví dụ kết quả chấm dịch cần có:
- IsCorrect.
- Score.
- CorrectedSentence.
- ExplanationVi.
- DetectedErrors.
- GrammarTags.
- AlternativeAnswers.
- SuggestedExercises.
- NeedsReview.

Điểm AI chỉ mang tính tham khảo.

============================================================
9. FIREBASE VÀ TỐI ƯU CHI PHÍ
============================================================

Sử dụng Firestore Spark Plan.

Hạn mức tham khảo tại thời điểm lập kế hoạch:
- Storage: 1 GiB.
- Reads: 50.000/ngày.
- Writes: 20.000/ngày.
- Deletes: 20.000/ngày.
- Outbound transfer: 10 GiB/tháng.

Codex cần xác minh lại hạn mức hiện hành.

Collections dự kiến:

users/{uid}
users/{uid}/settings
users/{uid}/decks
users/{uid}/vocabulary
users/{uid}/customWords
users/{uid}/reviewCards
users/{uid}/reviewHistory
users/{uid}/grammarProgress
users/{uid}/translationAttempts
users/{uid}/mistakes
users/{uid}/notes
users/{uid}/bookmarks
users/{uid}/dailyStats
users/{uid}/studySessions
users/{uid}/achievements
users/{uid}/inventory
users/{uid}/aiUsage

Yêu cầu:
- Thiết kế schema tối ưu NoSQL.
- Không lưu toàn bộ từ điển mặc định lên Firestore.
- Không đọc toàn bộ collections mỗi lần mở trang.
- Pagination.
- Cache.
- Chỉ đồng bộ những dữ liệu thay đổi.
- Tránh realtime listener không cần thiết.
- Quản lý index.
- Giới hạn kích thước document.
- Có Firebase Security Rules.
- Xác thực và phân quyền qua backend.
- Chống truy cập dữ liệu sai uid.
- Không để lộ Firebase Service Account.
- Ước tính Reads/Writes cho từng nghiệp vụ.
- Có cơ chế backup và restore dữ liệu cá nhân.

============================================================
10. PHONG CÁCH UI/UX
============================================================

Tôi muốn giao diện vui nhộn, sinh động, hiện đại, có tính
gamification và tạo cảm giác muốn học mỗi ngày.

Tham khảo:
- Duolingo: Learning Path, Streak, Quest.
- Quizlet: Flashcard.
- Kahoot: Trắc nghiệm.
- Finch: Nhân vật đồng hành.
- Anki: Ôn tập.

Hãy tạo ra thiết kế nguyên bản với nhận diện thương hiệu riêng.

Mascot dự kiến:
- Một chú cáo nhỏ tên Fritz.
- Có biểu cảm vui, buồn, động viên, ăn mừng, ngủ.
- Có thể mở khóa trang phục và phụ kiện.
- Xuất hiện trong Dashboard, bài học và màn hình kết quả.
- Có thể sử dụng SVG hoặc asset được thiết kế riêng.

Bảng màu tham khảo:
- Primary: #16C79A.
- Secondary: #4D96FF.
- Mascot Orange: #FF914D.
- Reward Yellow: #FFD43B.
- Purple: #9B72FF.
- Error: #FF6262.
- Background: #F5F9FC.
- Text: #243447.

Quy ước màu mạo từ:
- der: Xanh dương.
- die: Đỏ hồng.
- das: Xanh lá.
- Plural: Tím.

Yêu cầu thiết kế:
- Typography đẹp, hỗ trợ tiếng Việt và tiếng Đức.
- Rounded buttons có hiệu ứng nhấn.
- Card có chiều sâu vừa phải.
- Progress bar sinh động.
- Animation phản hồi đúng sai.
- Confetti khi hoàn thành bài học.
- Micro-interactions.
- Skeleton loading.
- Empty state.
- Error state.
- Offline state.
- Dark Mode.
- Responsive mobile, tablet, desktop.
- Accessibility.
- Reduced motion.
- Focus mode.
- Phím tắt.
- Bàn phím ä ö ü Ä Ö Ü ß.
- Ctrl + K tìm kiếm toàn hệ thống.
- Enter kiểm tra đáp án.
- Có thể tắt âm thanh.

Không muốn giao diện giống dashboard quản trị doanh nghiệp.
Không muốn giao diện chỉ gồm các card thống kê chung chung.
Không muốn quá nhiều gradient hoặc hiệu ứng rối mắt.
Không sử dụng emoji thay thế toàn bộ icon giao diện.
Không để giao diện quá trẻ con.
Ưu tiên tính thẩm mỹ, đồng bộ và chất lượng trải nghiệm thực tế.

============================================================
11. Ý TƯỞNG LEARNING MAP
============================================================

Xây dựng bản đồ hành trình đến nước Đức.

Các cột mốc dự kiến:
- Việt Nam: Khởi hành.
- Frankfurt: A1.1.
- Köln: A1.2.
- Hamburg: A2.1.
- München: A2.2.
- Stuttgart: B1.1.
- Leipzig: B1.2.
- Dresden: B2.1.
- Berlin: B2.2.
- Ausbildung: Mục tiêu cuối hành trình.

Mỗi thành phố có:
- Learning Path.
- Các Kapitel.
- Nhiệm vụ.
- Bài kiểm tra.
- Huy hiệu.
- Kiến thức văn hóa Đức.
- Phần thưởng.
- Mascot.

Vẫn cho phép người học truy cập tự do từng bài.

============================================================
12. DỮ LIỆU VÀ PHẠM VI MVP
============================================================

Mục tiêu dài hạn:
- 7.000 từ vựng đã chuẩn hóa.
- 160 bài ngữ pháp.
- 7.000 câu luyện dịch.
- 3.200 bài tập ngữ pháp.
- 180 bài luyện viết.
- 340 hội thoại.

Đây là mục tiêu nội dung dài hạn, không phải số lượng bắt buộc
phải tạo ngay lập tức hay tiêu chuẩn chính thức CEFR.

MVP ban đầu:
- Tập trung A1.
- 300 từ vựng chuẩn hóa.
- 15 chủ đề.
- 15 bài ngữ pháp.
- 300 câu luyện dịch.
- 150 bài tập ngữ pháp.
- 50 động từ thông dụng.

MVP cần có đầy đủ luồng học tập thực tế từ đầu đến cuối.

Không sử dụng mock data vĩnh viễn.
Không tạo dữ liệu hàng loạt chất lượng thấp chỉ để đủ số lượng.
Phân biệt rõ dữ liệu mẫu, dữ liệu nhập và dữ liệu đã kiểm duyệt.
Không tuyên bố hoàn thành nội dung khi chưa có dữ liệu thực tế.

============================================================
13. LỘ TRÌNH TRIỂN KHAI V2
Phase 0 — Discovery, data/license/free audit, curriculum metadata and task matrix.
Phase 1 — DataProcessor, dictionary pipeline.
Phase 2 — Interactive prototype, screenshots, user review mandatory before dependent UI rollout.
Phase 3 — Foundation, auth, Firestore, security, offline sync, retention contracts.
Phase 4 — Dictionary, IndexedDB, search.
Phase 5 — Vocabulary, FSRS, ExerciseGenerator, learning event contracts.
Phase 6 — Grammar, Content Manager, Curriculum Management, Personal Notebook.
Phase 7A — Translation, mandatory Gemini grading, Mistake Book.
Phase 7B — Mandatory AI Learning Assistant and Sentence Analyzer.
Phase 8 — Dashboard, Learning Map, Mastery/Recommendation/Weakness/DailyPlan/Analytics, gamification, Custom Study Session.
Phase 8.5 — Content Production and Quality Assurance (Content-ready gate).
Phase 9 — Integration/security/performance/cost/responsive audit and deployment preparation.
Phase 10 — Listening, Writing, Ausbildung, speaking support and advanced content.
Phase 11 — Advanced placement and Prüfungstraining (future; not MVP).
Core MVP software scope includes Phase 0–8.5 and Phase 9 hardening; integration/production separately verified. No credentials blocks live test only, not provider implementation. 7B requires 7A quota/provider and 6 curriculum/notes; 8 requires 5–7B events; 8.5 requires schema/tools and may author independently early; 9 production requires 8.5 Content-ready + live integration and owner approval. 10 and 11 post-MVP. Independent backend/data/test tasks can proceed while design awaits approval or live credentials missing, never waive dependent gate. Split into task IDs, never whole large phase in one turn.

14. YÊU CẦU VỀ CHẤT LƯỢNG CODE
============================================================

Hãy bổ sung vào Master Prompt các nguyên tắc:

- Clean Code.
- SOLID hợp lý.
- Separation of Concerns.
- TypeScript strict.
- Nullable reference types.
- Dependency Injection.
- Không sử dụng any tùy tiện.
- Không hardcode secret.
- Không tạo một component hoặc service khổng lồ.
- Không duplicate business logic.
- Không để code chết.
- Không bỏ qua lỗi build.
- Không tắt validation để vượt test.
- Không tự ý xóa hoặc ghi đè dữ liệu người dùng.
- Không thay đổi công nghệ chính nếu chưa có lý do và sự đồng ý.
- Không triển khai tính năng nửa vời rồi chuyển sang phase khác.
- Không tạo button không có chức năng.
- Không để placeholder trong các phần đã báo hoàn thành.
- Có xử lý loading, error, empty, offline.
- Có test cho nghiệp vụ quan trọng.
- Có tài liệu chạy local.
- Có .env.example.
- Có Dockerfile.
- Có hướng dẫn triển khai miễn phí.

Testing dự kiến:
- Vitest.
- React Testing Library.
- Playwright.
- xUnit.
- Integration Test.
- Firebase Emulator Suite khi phù hợp.

============================================================
15. QUẢN LÝ NGỮ CẢNH CHO CODEX
============================================================

Đây là dự án dài hạn có nhiều phase.

Tôi muốn khi Codex hết context, chuyển model hoặc mở session mới
thì vẫn có thể tiếp tục dự án mà không làm mất định hướng.

Hãy yêu cầu Codex tạo và duy trì các tài liệu sau:

- AGENTS.md
- README.md
- docs/PROJECT_OVERVIEW.md
- docs/REQUIREMENTS.md
- docs/ARCHITECTURE.md
- docs/TECH_STACK.md
- docs/DESIGN_SYSTEM.md
- docs/DATABASE_SCHEMA.md
- docs/API_SPECIFICATION.md
- docs/DICTIONARY_PIPELINE.md
- docs/AI_INTEGRATION.md
- docs/FREE_TIER_BUDGET.md
- docs/ROADMAP.md
- docs/TASKS.md
- docs/PROGRESS.md
- docs/DECISIONS.md
- docs/KNOWN_ISSUES.md
- docs/TESTING.md
- docs/DEPLOYMENT.md
- docs/HANDOFF.md

Không cần tạo tài liệu trùng lặp hoặc dài dòng vô ích.
Mỗi tài liệu phải có mục đích rõ ràng và được cập nhật khi có
thay đổi tương ứng.

Sau mỗi phase:
- Cập nhật tiến độ.
- Ghi rõ những gì đã hoàn thành.
- Ghi rõ những gì chưa hoàn thành.
- Ghi lại quyết định kỹ thuật quan trọng.
- Ghi lại lỗi tồn tại.
- Ghi lại các lệnh test đã chạy và kết quả.
- Ghi rõ bước triển khai tiếp theo.
- Không tự nhận hoàn thành khi chưa kiểm chứng.


## Yêu cầu V2 chi tiết (bắt buộc, ưu tiên nếu baseline chưa đầy đủ)
PHẦN 2. SỬA ĐỔI BẮT BUỘC SỐ 1
AI GEMINI PHẢI ĐƯỢC TÍCH HỢP TRONG MVP
============================================================

Quy định bắt buộc:

Việc lập trình và tích hợp Gemini AI là yêu cầu BẮT BUỘC
của MVP.

Việc người sử dụng bật hoặc tắt AI là tùy chọn.

Khả năng gọi Gemini thực tế phụ thuộc vào API Key, khu vực,
model và hạn mức Free Tier tại thời điểm sử dụng.

Codex bắt buộc phải triển khai đầy đủ:

- IAIProvider hoặc abstraction tương đương.
- GeminiProvider.
- AIGradingService.
- AIExplanationService.
- AIQuotaService.
- AIUsageTracking.
- AIResponseValidation.
- AIResultCache.
- API endpoints.
- Frontend hiển thị kết quả AI.
- Frontend hiển thị trạng thái quota nội bộ.
- Loading, error và fallback states.
- Cấu hình model thông qua environment variables.
- Structured JSON response.
- Timeout.
- Cancellation.
- Retry có giới hạn.
- Rate limiting.
- Circuit breaker.
- Token budget.
- Giới hạn lượt sử dụng mỗi ngày.
- Idempotency.
- Bảo vệ API Key.
- Không gửi thông tin nhạy cảm.
- Không tự động chuyển sang API trả phí.

Các chức năng AI bắt buộc trong MVP:

1. Chấm câu dịch Việt → Đức.
2. Chấm câu dịch Đức → Việt.
3. Giải thích lỗi bằng tiếng Việt.
4. Đưa ra câu sửa chính xác.
5. Đưa ra cách diễn đạt tự nhiên hơn.
6. Phân loại lỗi ngữ pháp.
7. Liên kết tới kiến thức ngữ pháp tương ứng khi xác định được.

Nếu chưa có API Key:
- Vẫn phải triển khai đầy đủ provider thật.
- Vẫn phải triển khai frontend và backend.
- Vẫn phải chạy unit test và integration test bằng test double.
- Chỉ đánh dấu phần kiểm thử gọi API thực tế là BLOCKED.
- Không được coi test double là Gemini thật.
- Không được bỏ qua toàn bộ module AI.
- Không được đánh dấu Integration-ready khi chưa kiểm thử thật.

Khi hết quota, website phải tiếp tục hoạt động bằng thuật toán
chấm bài có sẵn và cho phép người học tự đối chiếu.

============================================================
PHẦN 3. SỬA ĐỔI BẮT BUỘC SỐ 2
CÁ NHÂN HÓA VÀ THUẬT TOÁN ĐỀ XUẤT HỌC TẬP
============================================================

Trong V1, chức năng cá nhân hóa chưa được đặc tả đủ sâu.

Tôi muốn bạn bổ sung thiết kế và yêu cầu triển khai cụ thể cho:

- RecommendationEngine.
- MasteryEngine.
- WeaknessDetectionService.
- DailyLearningPlanService.
- LearningAnalyticsService.

Có thể thay đổi tên theo kiến trúc phù hợp nhưng phải giữ
đầy đủ chức năng.

Hệ thống cần theo dõi riêng:

1. Vocabulary Mastery.
2. Grammar Mastery.
3. Translation Mastery.
4. Listening Mastery khi module được triển khai.
5. Writing Mastery khi module được triển khai.
6. Learning Behavior.

Đối với từng từ vựng cần theo dõi độc lập:

- Nhớ nghĩa.
- Nhớ chính tả.
- Nhớ mạo từ.
- Nhớ dạng số nhiều.
- Nhớ dạng chia động từ.
- Khả năng nghe.
- Khả năng sử dụng trong câu.

Ví dụ người dùng nhớ Apfel nghĩa là quả táo nhưng thường xuyên
sai mạo từ der thì hệ thống cần tăng tần suất luyện Artikel.

Đối với ngữ pháp cần theo dõi:

- Số lần làm bài.
- Số lần đúng.
- Số lần sai.
- Tỷ lệ chính xác.
- Lần luyện tập gần nhất.
- Mức độ sử dụng gợi ý.
- Mức độ thành thạo.
- Xu hướng cải thiện.
- Độ tin cậy của dữ liệu đánh giá.

Không được kết luận người dùng đã thành thạo một kiến thức
chỉ dựa trên một hoặc hai lần trả lời đúng.

Đề xuất công thức trọng số mặc định cho RecommendationEngine:

- Tần suất mắc lỗi: 35%.
- Nguy cơ quên kiến thức: 30%.
- Mức độ phù hợp trình độ: 20%.
- Mục tiêu cá nhân: 15%.

Hãy phân tích tính hợp lý của công thức này, chuẩn hóa các thành
phần về cùng thang điểm, xử lý trường hợp chưa có dữ liệu và
cho phép cấu hình trọng số.

Không coi công thức trên là một mô hình khoa học đã được
kiểm chứng. Đây là baseline có thể cải thiện sau khi có dữ liệu.

Ví dụ:

Người dùng có mức thành thạo:
- Präsens: 95%.
- Artikel: 80%.
- Akkusativ: 75%.
- Dativ: 40%.
- Perfekt: 35%.

Khi luyện dịch 10 câu, hệ thống có thể đề xuất:
- 4 câu Perfekt.
- 3 câu Dativ.
- 2 câu kết hợp Perfekt và Dativ.
- 1 câu ôn kiến thức đã học.

Yêu cầu bổ sung:

- Cold-start strategy.
- Không tạo vòng lặp chỉ học kiến thức yếu.
- Cân bằng kiến thức mới và kiến thức ôn tập.
- Ưu tiên nội dung theo Kapitel đang học trên lớp.
- Giải thích lý do đề xuất bài tập.
- Cho phép người học thay đổi đề xuất.
- Không cần gọi AI cho thuật toán đề xuất cơ bản.
- Có unit test cho từng trường hợp.
- Không dùng điểm AI chưa xác minh làm căn cứ duy nhất
  để thay đổi mức độ thành thạo.

============================================================
PHẦN 4. SỬA ĐỔI BẮT BUỘC SỐ 3
BỔ SUNG PHASE HOÀN THIỆN NỘI DUNG HỌC TẬP
============================================================

Trong V1, việc phân biệt Software-ready và Content-ready là
điểm tốt cần giữ nguyên.

Tuy nhiên, các phase hiện tại có khả năng hoàn thành toàn bộ
phần mềm trong khi dữ liệu học tập vẫn quá ít.

Tôi muốn bổ sung một phase riêng:

PHASE 8.5 — CONTENT PRODUCTION AND QUALITY ASSURANCE

Phase này chịu trách nhiệm trực tiếp hoàn thiện dữ liệu MVP.

Mục tiêu nghiệm thu:

- Tối thiểu 300 từ vựng A1 đã kiểm duyệt.
- Trong đó có tối thiểu 50 động từ phổ biến.
- Tối thiểu 15 chủ đề từ vựng.
- Tối thiểu 15 bài ngữ pháp hoàn chỉnh.
- Tối thiểu 300 câu luyện dịch được kiểm duyệt.
- Tối thiểu 150 bài tập ngữ pháp.
- Không có bài tập thiếu đáp án.
- Không có liên kết kiến thức bị hỏng.
- Không tính các dạng chia thành từ gốc độc lập.
- Không tính dữ liệu trùng lặp vào số lượng hoàn thành.
- Có thông tin nguồn và trạng thái kiểm duyệt.

Phase này phải bao gồm:

1. Kiểm tra dữ liệu hiện có.
2. Phát hiện những nội dung còn thiếu.
3. Tạo kế hoạch bổ sung.
4. Xử lý dữ liệu từ nguồn hợp lệ.
5. Tự biên soạn nội dung phù hợp.
6. Kiểm tra chất lượng tiếng Đức.
7. Kiểm tra nghĩa tiếng Việt.
8. Kiểm tra độ phù hợp với A1.
9. Kiểm tra trùng lặp.
10. Kiểm tra liên kết giữa từ vựng, ngữ pháp và bài tập.
11. Xuất báo cáo thống kê thực tế.
12. Tạo công cụ hỗ trợ kiểm duyệt thủ công khi cần.

Yêu cầu Codex xây dựng các lệnh kiểm tra dữ liệu có thể chạy lại,
ví dụ:

- content audit.
- content validate.
- content coverage.
- content duplicates.
- content export.
- content report.

Không được sử dụng nội dung AI sinh hàng loạt chưa kiểm duyệt
để báo cáo đủ số lượng.

Không được tự nhận dữ liệu đã được con người xác minh nếu chưa
thực sự được xác minh.

Nếu còn thiếu dữ liệu thì phải ghi rõ:
- Số lượng hiện có.
- Số lượng còn thiếu.
- Nguyên nhân.
- Công việc có thể tiếp tục.
- Công việc cần người dùng kiểm duyệt.

Chỉ đánh dấu Content-ready khi đạt đầy đủ tiêu chí nội dung.

============================================================
PHẦN 5. SỬA ĐỔI BẮT BUỘC SỐ 4
ĐẶC TẢ CHI TIẾT GIÁO TRÌNH NETZWERK NEU
============================================================

Tôi đang học theo giáo trình Netzwerk neu.

Website cần hỗ trợ việc học song song với giáo trình trên lớp.

Bổ sung Curriculum Management với cấu trúc:

Textbook
→ Edition
→ CEFR Level
→ Volume
→ Kapitel
→ Learning Objectives
→ Vocabulary
→ Grammar
→ Redemittel
→ Exercises
→ Kapiteltest
→ Personal Notes.

Hỗ trợ:

- Netzwerk neu A1.1.
- Netzwerk neu A1.2.
- Netzwerk neu A2.1.
- Netzwerk neu A2.2.
- Netzwerk neu B1.1.
- Netzwerk neu B1.2.
- Chương trình B2 bổ sung.

Hãy kiểm tra cấu trúc giáo trình chính thức, tránh tự bịa tên
chương, thứ tự bài hoặc nội dung giáo trình.

Không sao chép trái phép nội dung sách.

Phải cho phép người dùng:

- Chọn giáo trình đang học.
- Chọn phiên bản nếu cần.
- Chọn trình độ.
- Chọn Kapitel hiện tại.
- Đánh dấu Kapitel đã học.
- Theo dõi tiến độ từng Kapitel.
- Tự thêm kiến thức giáo viên giảng trên lớp.
- Tự nhập từ mới theo Kapitel.
- Tạo bài tập theo Kapitel.
- Xem lại lỗi sai theo Kapitel.
- Luyện dịch theo Kapitel.
- Ôn nhiều Kapitel cùng lúc.
- Thay đổi giáo trình mà không mất lịch sử học từ.

Dashboard và RecommendationEngine phải sử dụng thông tin
Kapitel hiện tại để đưa ra kế hoạch phù hợp.

Không khóa cứng bài học theo thứ tự bắt buộc.

============================================================
PHẦN 6. SỬA ĐỔI BẮT BUỘC SỐ 5
XÂY DỰNG EXERCISE GENERATOR
============================================================

Bổ sung một ExerciseGenerator dùng chung cho các module.

Mục tiêu là tận dụng dữ liệu từ điển và dữ liệu ngữ pháp
đã kiểm duyệt để tạo nhiều dạng bài tập mà không cần gọi AI.

Ví dụ chỉ với một mục từ:

der Apfel
Plural: die Äpfel
Vietnamese: quả táo

Hệ thống có thể tạo:

1. Flashcard.
2. Chọn nghĩa tiếng Việt.
3. Chọn từ tiếng Đức.
4. Chọn der/die/das.
5. Nhập số nhiều.
6. Nhập chính tả.
7. Nghe và nhập từ.
8. Ghép từ với nghĩa.
9. Điền từ vào câu nếu có câu mẫu phù hợp.

Đối với động từ:

- Chia Präsens.
- Chia Präteritum.
- Chọn haben/sein.
- Nhập Partizip II.
- Xác định cách đi kèm.
- Xác định giới từ đi kèm.
- Sử dụng trong câu.

Yêu cầu kỹ thuật:

- Sinh bài tập theo quy tắc xác định.
- Không sinh bài thiếu dữ liệu đầu vào.
- Không tự suy diễn các dạng ngữ pháp chưa kiểm chứng.
- Không gọi AI nếu thuật toán có thể xử lý.
- Sinh đáp án nhiễu hợp lý.
- Kiểm tra tính duy nhất của đáp án trong bài single choice.
- Không tạo đáp án nhiễu trùng nghĩa gây tranh cãi.
- Hạn chế câu hỏi lặp lại.
- Hỗ trợ độ khó.
- Hỗ trợ seed để tái tạo bài kiểm thử.
- Lưu generation version.
- Hỗ trợ kiểm thử tự động.
- Liên kết FSRS và Mistake Book.

============================================================
PHẦN 7. SỬA ĐỔI BẮT BUỘC SỐ 6
BỔ SUNG AI LEARNING ASSISTANT
============================================================

Chia Phase 7 thành hai phần:

PHASE 7A — TRANSLATION, AI GRADING AND MISTAKE BOOK.

PHASE 7B — AI LEARNING ASSISTANT.

Phase 7B cần đặc tả đầy đủ:

1. Giải thích từ vựng.
2. Giải thích ngữ pháp.
3. Phân tích cấu trúc câu.
4. Phân biệt từ gần nghĩa.
5. Đề xuất cách diễn đạt tự nhiên.
6. Sinh bài tập theo yêu cầu.
7. Sinh câu luyện dịch theo kiến thức đang học.
8. Giải thích lý do người học mắc lỗi.
9. Gợi ý bài học liên quan.
10. Hỏi đáp kiến thức tiếng Đức bằng tiếng Việt.

Ví dụ câu hỏi:

- Tại sao câu này dùng dem thay vì den?
- Phân biệt kennen và wissen.
- Khi nào Perfekt dùng haben và khi nào dùng sein?
- Hãy cho tôi 10 câu luyện Dativ với những từ đang học.
- Phân tích từng thành phần trong câu này.

Yêu cầu AI có khả năng nhận context từ:
- Trình độ hiện tại.
- Kapitel hiện tại.
- Từ đang học.
- Kiến thức vừa tra cứu.
- Câu trả lời sai hiện tại.

Chỉ truyền context tối thiểu cần thiết.

AI phải được tích hợp theo Free Tier.

Không gửi toàn bộ database hoặc lịch sử cá nhân cho AI.
Có quota, cache, fallback và trạng thái unavailable.

Không để AI tự động thay đổi kho kiến thức đã kiểm duyệt.

============================================================
PHẦN 8. SỬA ĐỔI BẮT BUỘC SỐ 7
NÂNG CẤP QUY TRÌNH DUYỆT UI/UX
============================================================

V2 yêu cầu prototype tương tác và duyệt tập trung; tài liệu thiết kế không thay thế gate.

Phase 2 phải tạo prototype giao diện tương tác thực tế trước
khi triển khai hàng loạt các màn hình nghiệp vụ.

Yêu cầu tối thiểu 7 màn hình:

1. Dashboard.
2. Learning Map.
3. Vocabulary Flashcard.
4. Dictionary.
5. Translation Practice.
6. Grammar Detail.
7. Lesson Result.

Mỗi màn hình cần có:

- Desktop preview.
- Mobile preview.
- Responsive behavior.
- Interaction states.
- Navigation.
- Loading state khi phù hợp.
- Empty state khi phù hợp.
- Error state khi phù hợp.
- Light mode.
- Dark mode.
- Animation phù hợp.

Phong cách:

- Gamification.
- Vui nhộn.
- Hiện đại.
- Có nhận diện thương hiệu riêng.
- Mascot cáo Fritz.
- Phù hợp với người trưởng thành.
- Học tập trực quan.
- Có chiều sâu thị giác.
- Không dùng emoji làm hệ thống icon chính.
- Không tạo dashboard quản trị doanh nghiệp nhàm chán.
- Không lạm dụng gradient.
- Không sử dụng giao diện chung chung thường thấy ở website AI.
- Không sao chép nguyên giao diện của sản phẩm khác.

Yêu cầu Codex:

- Chạy prototype.
- Chụp screenshot thật bằng Playwright hoặc công cụ phù hợp.
- Kiểm tra overflow.
- Kiểm tra typography.
- Kiểm tra khoảng cách và phân cấp thị giác.
- Kiểm tra responsive.
- Kiểm tra bàn phím và accessibility.
- Kiểm tra animation.
- Tự review và chỉnh sửa các lỗi giao diện rõ ràng.

Sau khi hoàn thành prototype, cần có một điểm duyệt giao diện
tập trung để tôi xem trước khi triển khai hàng loạt.

Không yêu cầu tôi xác nhận từng component nhỏ.

Những công việc backend, dữ liệu hoặc test độc lập vẫn được
phép tiếp tục nếu chưa phụ thuộc vào quyết định giao diện.

============================================================
PHẦN 9. SỬA ĐỔI BẮT BUỘC SỐ 8
DATA RETENTION VÀ KIỂM SOÁT FIRESTORE
============================================================

Trong V1 đã có các dữ liệu đồng bộ như:

- operationReceipts.
- syncChanges.
- tombstones.
- reviewHistory.
- translationAttempts.
- aiUsage.

Cần xây dựng Data Retention Policy để tránh việc dữ liệu tăng
không giới hạn trong quá trình sử dụng lâu dài.

Hãy thiết kế chính sách riêng cho:

- Từ vựng cá nhân.
- Ghi chú.
- Trạng thái FSRS.
- Lịch sử ôn tập.
- Tiến độ ngữ pháp.
- Lịch sử dịch câu.
- AI cache.
- AI usage.
- Sync receipts.
- Tombstones.
- Log kỹ thuật.
- Daily statistics.
- Monthly statistics.

Yêu cầu:

- Không tự động xóa dữ liệu học tập quan trọng.
- Không xóa dữ liệu chưa đồng bộ.
- Không làm mất khả năng phục hồi thiết bị offline lâu ngày.
- Có versioned backup.
- Có restore preview.
- Có phương án tổng hợp dữ liệu lịch sử.
- Không sử dụng Firebase TTL hoặc dịch vụ yêu cầu Billing.
- Không sử dụng scheduled services trả phí.
- Đề xuất cơ chế cleanup miễn phí.
- Tính cả chi phí reads, writes, deletes của cleanup.
- Tính cả index storage và sync metadata.
- Ước tính dung lượng sau 1, 3 và 5 năm sử dụng.
- Có cấu hình ngưỡng cảnh báo khi gần vượt quota.

============================================================
PHẦN 10. BỔ SUNG CHỨC NĂNG MỚI
============================================================

Các chức năng dưới đây cần được thêm vào Product Backlog,
Requirements và Roadmap.

Không được làm ảnh hưởng đến phạm vi MVP cốt lõi nếu chúng
chưa cần thiết ở giai đoạn đầu.

------------------------------------------------------------
10.1. PLACEMENT TEST
------------------------------------------------------------

Bài đánh giá trình độ đầu vào.

- Từ vựng.
- Ngữ pháp.
- Mạo từ.
- Chia động từ.
- Dịch câu.
- Xác định điểm mạnh và điểm yếu.
- Đề xuất trình độ bắt đầu.
- Đề xuất kiến thức cần ôn lại.
- Cho phép bỏ qua và chọn Kapitel thủ công.

Đây là đánh giá nội bộ, không phải chứng nhận CEFR.

------------------------------------------------------------
10.2. SENTENCE ANALYZER
------------------------------------------------------------

Đây là chức năng tôi đánh giá cao và muốn ưu tiên trong
AI Learning Assistant.

Ví dụ câu:

Gestern habe ich meinem Freund ein Buch geschenkt.

Hệ thống cần có khả năng phân tích:

- Gestern: Trạng ngữ thời gian.
- habe: Trợ động từ.
- ich: Chủ ngữ Nominativ.
- meinem Freund: Tân ngữ Dativ.
- ein Buch: Tân ngữ Akkusativ.
- geschenkt: Partizip II.

Cho phép:

- Highlight từng thành phần.
- Hiển thị màu sắc theo vai trò ngữ pháp.
- Bấm vào từ để tra cứu.
- Bấm vào cấu trúc để xem kiến thức.
- Hiển thị từ gốc.
- Giải thích trật tự từ.
- Giải thích lý do sử dụng cách.
- Lưu câu vào sổ tay.
- Chuyển câu thành bài tập phù hợp.

Không khẳng định kết quả phân tích AI luôn chính xác.

------------------------------------------------------------
10.3. PERSONAL NOTEBOOK
------------------------------------------------------------

- Ghi chú theo ngày.
- Ghi chú theo Kapitel.
- Ghi chú theo từ vựng.
- Ghi chú ngữ pháp.
- Soạn thảo Markdown.
- Bảng biểu.
- Gắn tag.
- Tìm kiếm.
- Liên kết trực tiếp tới từ điển.
- Liên kết bài ngữ pháp.
- Lưu câu mẫu của giáo viên.
- Chuyển ghi chú thành Flashcard.
- Import/Export.

------------------------------------------------------------
10.4. CUSTOM STUDY SESSION
------------------------------------------------------------

Cho phép người dùng tự tạo phiên học.

Ví dụ:
- Thời lượng 30 phút.
- Trình độ A1.
- Kapitel hiện tại.
- Học 10 từ mới.
- Ôn 20 từ.
- Luyện dịch 10 câu.
- Ưu tiên Dativ.
- Không luyện nghe.

Hệ thống tự tạo danh sách hoạt động.

Sau khi hoàn thành:
- Tổng hợp kết quả.
- Thời gian học thực tế.
- Số từ đã học.
- Các lỗi sai.
- Kiến thức cần ôn.
- XP nhận được.
- Mức độ cải thiện.
- Đề xuất cho phiên tiếp theo.

Hỗ trợ tạm dừng, tiếp tục và lưu phiên học.

------------------------------------------------------------
10.5. PRÜFUNGSTRAINING
------------------------------------------------------------

Module luyện thi trong tương lai.

- Goethe.
- TELC.
- ÖSD.
- Lesen.
- Hören.
- Schreiben.
- Sprechen.
- Thi thử tính giờ.
- Thống kê theo kỹ năng.
- Lịch sử bài thi.

Chưa triển khai trong MVP.

Không tự ý sao chép đề thi có bản quyền hoặc giả định người dùng
đã lựa chọn một kỳ thi cụ thể.

============================================================

PHẦN 12. BỔ SUNG TÀI LIỆU QUẢN LÝ DỰ ÁN
============================================================

Ngoài những tài liệu đã có trong V1, hãy yêu cầu Codex tạo
và duy trì các tài liệu phù hợp sau:

- docs/CURRICULUM.md
- docs/LEARNING_ALGORITHMS.md
- docs/RECOMMENDATION_ENGINE.md
- docs/EXERCISE_GENERATOR.md
- docs/CONTENT_GUIDELINES.md
- docs/CONTENT_COVERAGE.md
- docs/CONTENT_REVIEW_POLICY.md
- docs/DATA_RETENTION.md
- docs/AI_USAGE_POLICY.md
- docs/AI_GRADING_RUBRIC.md
- docs/AI_PROMPTS.md
- docs/QUALITY_GATES.md
- docs/ACCEPTANCE_CRITERIA.md
- docs/REQUIREMENTS_TRACEABILITY.md

Có thể gộp những tài liệu có nội dung trùng lặp để tránh việc
quản lý quá nhiều file không cần thiết.

Hãy xây dựng REQUIREMENTS TRACEABILITY MATRIX để theo dõi:

- Requirement ID.
- Tên chức năng.
- Priority.
- Phase.
- Module.
- Dependencies.
- Acceptance Criteria.
- Test IDs.
- Implementation Status.
- Verification Status.
- Evidence.

Mục đích để tránh việc Codex bỏ sót chức năng khi dự án kéo dài
qua nhiều session.

============================================================
PHẦN 13. BỔ SUNG QUY TẮC LÀM VIỆC CHO CODEX
============================================================

Hãy cập nhật AGENTS.md và các prompt liên quan.

Codex phải:

1. Đọc AGENTS.md và tài liệu trạng thái trước khi làm việc.

2. Kiểm tra repository thực tế trước khi tin vào tài liệu.

3. Không tự ý thay đổi stack.

4. Không tự ý xóa chức năng hoặc giảm phạm vi dự án chỉ vì
   một cách triển khai gặp khó khăn.

5. Nếu một phương án kỹ thuật thất bại, chủ động tìm phương án
   thay thế trong phạm vi công nghệ và ngân sách cho phép.

6. Không dừng lại để hỏi những quyết định kỹ thuật thông thường
   mà Codex có thể tự giải quyết.

7. Không tự nhận hoàn thành nếu chưa chạy kiểm thử phù hợp.

8. Không sử dụng mock data để giả lập một chức năng production.

9. Không tạo button không hoạt động.

10. Không tạo TODO hoặc placeholder rồi báo hoàn thành.

11. Không tắt validation hoặc sửa test sai mục đích để PASS.

12. Không tự ý commit, push, deploy, bật billing hoặc thay đổi
    tài khoản cloud khi chưa được cho phép.

13. Không đưa secret hoặc credentials vào source code, log,
    screenshot hay tài liệu.

14. Khi thiếu credentials, tiếp tục những phần độc lập có thể
    triển khai và kiểm thử được.

15. Sau mỗi task, cập nhật tình trạng thực tế và bằng chứng.

16. Sau mỗi phase, báo cáo bằng tiếng Việt.

17. Khi gặp lỗi, phải phân biệt:
    - Lỗi source code.
    - Lỗi môi trường.
    - Lỗi cấu hình.
    - Lỗi dữ liệu.
    - Lỗi dịch vụ bên ngoài.
    - Lỗi do thiếu quyền truy cập.

18. Khi chuyển session, phải có thể tiếp tục từ task gần nhất
    mà không khởi tạo lại dự án.

19. Tránh đọc lại toàn bộ tài liệu không liên quan gây lãng phí
    context. Xác định tài liệu cần đọc theo task hiện tại.

20. Các quyết định thay đổi kiến trúc phải được ghi vào ADR
    hoặc DECISIONS.md phù hợp.

============================================================

## Hợp đồng bổ sung
- MVP AI grading + assistant/analyzer đều phải lập trình thật; không key chỉ block live verification. Content-ready bắt buộc Phase 8.5. Placement onboarding thủ công ở Phase 3/8; bài đánh giá tự động đầy đủ Phase 11, không certification. Personal Notebook đầy đủ cơ bản Phase 6, analyzer save/convert Phase 7B. Custom session Phase 8.
- Các công thức, retention thresholds là baseline đề xuất configurable (không phải tiêu chuẩn khoa học hoặc quota đo); chi tiết tại 12_LEARNING_ALGORITHMS_PROMPT.md và 15_DATA_RETENTION_PROMPT.md. ExerciseGenerator: chỉ dữ liệu reviewed và applicable, không bịa morphology; seed + generationVersion + itemVersion, duy nhất answer, deterministic distractors, reproducible, FSRS/mistakes events.
- Prototype 7 màn hình tương tác, screenshots thật desktop/mobile cả light/dark; duyệt tập trung bởi owner; nếu chưa duyệt, UI rollout BLOCKED, backend/data/tests độc lập vẫn tiếp tục. Phase 9 kiểm tra tất cả gates. Các prompt chuyên sâu và matrix thuộc bộ kit, không thay thế yêu cầu.
