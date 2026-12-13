# Kiểm toán tám nguồn · 13/12/2026

Mỗi tệp tải thực tế có URL, số byte và SHA-256 trong [profile.json](profile.json). S1/S2 chỉ lấy byte 0–1048575, bỏ dòng cuối không đủ. S3–S7 đọc toàn bộ **các tệp đã chọn**. Dump theo ngày có thể thay đổi tại cùng URL. Giữ raw trong thư mục Git bỏ qua. [Cách chạy lại](../../docs/TESTING.md).

| ID và nguồn | Kết quả tại máy | Giấy phép, điều kiện và quyết định |
|---|---|---|
| S1 [Kaikki German](https://kaikki.org/dictionary/German/index.html) | Mẫu đầu enwiktionary: 205 dòng tiếng Đức, 166 headword, 300 sense, 1.631 dạng khác nhau. Trang nguồn ghi 353.033 dạng, bản postprocessed sẽ ngừng cung cấp. | Có điều kiện. Nhà cung cấp nêu CC BY-SA/GFDL. Ghi trang mục từ, tác giả qua lịch sử sửa đổi, nguồn dump, giấy phép và thay đổi. Kiểm riêng phần bổ sung từ nguồn khác, tách gói. [Điều khoản Kaikki](https://kaikki.org/dictionary/) |
| S2 [de Wiktionary raw](https://kaikki.org/dewiktionary/rawdata.html) | Mẫu đầu đa ngôn ngữ, 48/95 dòng là DE, 39 headword, 84 sense. Bank có hai bản ghi danh từ lần lượt 6 và 2 sense. Gloss bằng tiếng Đức. | Có điều kiện như S1, lọc lang_code=de và giữ nhóm sense riêng. [Giấy phép edition](https://kaikki.org/dewiktionary/) |
| S3 [vi Wiktionary raw](https://kaikki.org/viwiktionary/rawdata.html) | 425.353 dòng toàn dump, 1.813 dòng DE, 1.717 headword, 1.932 sense, 1.924 có gloss. 623 headword ứng viên lemma theo bộ lọc trong script. | Có điều kiện với attribution và share-alike theo [edition](https://kaikki.org/viwiktionary/). Ứng viên cho nghĩa Việt. Gloss có mặt không chứng minh đúng ngôn ngữ, đúng nghĩa hoặc đúng A1. |
| S4 [vnme-data v1.0.0](https://github.com/tecxmate/vnme-data/releases/tag/v1.0.0) | 15.241.216 byte, 54.153 words, 55.600 meanings. 42.252 headword DE và 11.917 VI theo nguồn. Có chung chuỗi giữa hai chiều. Cả 55.600 ô part_of_speech thiếu. Integrity OK, 0 lỗi khóa ngoại. | Repo ghi Hồ Ngọc Đức → undertheseanlp → tecxmate, GPL-3.0. [Upstream underthesea](https://github.com/undertheseanlp/dictionary/blob/master/README.md) mô tả GPL cho mã nguồn. Chờ đối chiếu quyền của dữ liệu gốc với bản chuyển SQLite, yêu cầu notice/nguồn tương ứng khi phân phối. Chỉ đối chiếu nội bộ. [Tuyên bố của mirror](https://github.com/tecxmate/vnme-data) |
| S5 [OVDP StarDict](https://sourceforge.net/projects/ovdp/files/Stardict/German/) | DucViet.zip, CRC hợp lệ. 43.680 bản ghi idx, 43.637 chuỗi phân biệt. Toàn bộ 42.252 headword DE ở S4 xuất hiện trong S5. | BLOCKED phân phối. ZIP chỉ chứa .ifo/.idx/.dict, thiếu văn bản quyền cho corpus. Độ trùng headword chưa chứng minh cùng quyền hay cùng nghĩa. |
| S6 [Grundwortschatz](https://huggingface.co/datasets/cstr/grundwortschatz-voc-de) | Bản app SQLite có 13.040 dòng words, 10.853 lemma phân biệt khác rỗng, 4.346 dòng có article. Toàn bộ 27.587 dòng translations mang mã en. | Card ghi GPL-3.0 và nghĩa vụ khác nhau theo thành phần (DWDS, Wiktionary, childLex, các bang). Chỉ tham khảo tần suất. Chờ mapping quyền từng trường trước khi đóng gói. |
| S7 [Tatoeba](https://tatoeba.org/en/downloads) | 471 cặp ID trực tiếp VI–DE riêng biệt, 470 khớp cả hai tệp câu chi tiết và có tên tác giả hai phía. Một link thiếu đầu mút, loại khỏi tập ứng viên. | Văn bản CC BY 2.0 FR, một phần có CC0. Cần giữ hai sentence ID, tác giả và liên kết, xác minh quyền từng câu và QA song ngữ. Audio có điều kiện riêng. |
| S8 [Goethe-Institut](https://www.goethe.de/de/spr/prf/ueb/pa1.html) | Đã xác minh trang A1 có Wortliste Start Deutsch 1. Không tải corpus, không có hash hay số lemma. | Chỉ tham chiếu trình độ. Chưa có quyền xuất bản lại danh sách, bài thi hoặc media. [Điều khoản](https://www.goethe.de/en/imp.html) |

## Kiểm tra ngôn ngữ

Trong S4, Schule lẫn nghĩa “đàn cá” qua tiếng Anh và trường học. Bank gộp ngân hàng, ghế và nhiều nghĩa khác. S2 cho thấy cần tách nhóm sense. S4 có headword gegangen, Bücher, besser, thiếu geholfen và Kindern theo đối sánh chính xác. Bản ghi Bücher chủ yếu chứa cụm từ. S4 không có khóa quan hệ form→lemma. Giữ riêng Maße và Masse.

Đã đối chiếu năm cặp dạng với trang lemma: [gegangen → gehen](https://kaikki.org/dictionary/German/meaning/g/ge/gehen.html), [geholfen → helfen](https://kaikki.org/dictionary/German/meaning/h/he/helfen.html), [Bücher → Buch](https://kaikki.org/dictionary/German/meaning/B/Bu/Buch.html), [Kindern → Kind](https://kaikki.org/dictionary/German/meaning/K/Ki/Kind.html), [besser → gut](https://kaikki.org/dictionary/German/meaning/g/gu/gut.html). Chưa có chỉ mục tìm kiếm của sản phẩm.

Trong dump S3, Haus có cả danh từ và tên riêng, Familie có nghĩa thông thường và nghĩa phân loại học, lernen có sense thiếu gloss. Tần suất xuất hiện trong dump chưa cho biết độ phủ của một Kapitel. Mẫu đầu S1/S2 có thiên lệch thứ tự. Chỉ số candidate_de_lemmas đếm headword NFC có ít nhất một sense không mang cờ form_of/form-of, chưa phân giải homograph. S4 meanings là khối văn bản có thể chứa nhiều nghĩa.

## Phép thử độ phủ alpha

Chủ đề thăm dò do kỹ sư chọn: tự giới thiệu. Nhà xuất bản có tài liệu phụ trợ cho chủ đề này ở Kapitel 1 A1; tập 10 mục dưới đây do dự án chọn để kiểm tra, không phải danh sách chính thức của sách. [Metadata Klett](https://www.klett-sprachen.de/netzwerk-neu/r-2870/605)

Trên **toàn bộ S3**, lọc lang_code=de, headword NFC khớp chính xác và sense có gloss: Deutsch (1 sense), du (1), sprechen (4). Có **3/10 mục**. Các mục Hallo, Name, heißen, ich, kommen, lernen, wohnen không trả về gloss theo phép thử; riêng lernen có bản ghi nhưng thiếu gloss. Chưa kiểm các alias và chưa đánh giá chất lượng từng gloss. Không dùng tỷ lệ mẫu này để ngoại suy độ phủ A1. Kết quả có thể tái chạy ở trường alpha_probe_glossed_senses trong profile.json.

**Kết luận trước khi chọn chủ đề (lịch sử): BLOCKED.** Có nguồn ứng viên với điều kiện tái sử dụng đã công bố. Chưa chứng minh tập từ, nghĩa VI và hình thái đủ cho một Kapitel alpha cụ thể, kèm truy xuất attribution và người duyệt. Không cần giải phóng quyền của cả tám nguồn mới mở gate. Ưu tiên S1–S3 và câu tự biên soạn, chỉ dùng S7 nếu xác minh từng cặp. Chưa nhập hoặc phát hành bản ghi nào.

**Đánh giá lại: PASS discovery.** Sau quyết định chọn chủ đề tự biên soạn, đã đối chiếu 10/10 mục bằng phiên bản Wiktionary cụ thể. Cả 10 đang chờ chủ dự án duyệt nội dung. [Bảng đối chiếu và quyền](alpha-tu-gioi-thieu.md).
