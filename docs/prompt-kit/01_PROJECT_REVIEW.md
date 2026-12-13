# 01 — Project Review | DeutschQuest
Ngày rà soát: 13/12/2026. Đặc tả gốc: PROJECT_REQUIREMENTS_SOURCE.txt. Đây là thiết kế đề xuất, chưa phải kết quả triển khai hay data audit thực tế.

## Kết luận
Giữ React/TypeScript/Vite + ASP.NET Core .NET 10 + Firestore Spark + Gemini Free + Cloudflare Pages + Render Free. Modular monolith phù hợp với ứng dụng cá nhân; không cần microservices, message broker, Kubernetes hay vector DB. 15 module là phạm vi sản phẩm dài hạn; ưu tiên lát cắt A1 có thể học thật trước. Không thay đổi mục tiêu nội dung gốc; nghiệm thu nội dung riêng với nghiệm thu phần mềm.

## Rủi ro và quyết định kỹ thuật đề xuất
| Rủi ro | Thiết kế đề xuất | Bằng chứng nghiệm thu |
|---|---|---|
| Firestore Admin bỏ qua Security Rules | API-only cho dữ liệu cá nhân; deny trực tiếp từ client; verify token, allowlist UID, mọi path derive từ principal; IAM tối thiểu | 401/403, cross-UID tests, emulator rules tests |
| CORS và secret | Origin allowlist chính xác, HTTPS, Bearer ID token, không nhận uid từ body; secret runtime, không log token | secret scan, test origin/token sai |
| Cold start Render, đĩa ephemeral | Offline shell; backoff; API không lưu DB/files bền trên Render; xử lý wake-up có thông báo | reload offline, restart container không mất dữ liệu đã sync |
| Đồng bộ hai thiết bị | Outbox IndexedDB theo UID, operation ID, revision, receipt transaction, cursor changes + tombstone; không silent overwrite | gửi trùng, mất ACK, conflict, delete/resurrection, account switch |
| FSRS offline và online lệch | Backend canonical scheduler; offline ghi review event và dùng lịch cache; nếu preview lịch offline cần golden fixtures parity; recompute canonical sau sync | review đồng thời, UTC/DST, replay idempotent |
| Chi phí read/write do analytics | Cursor pagination, bounded batch, summary chỉ cập nhật idempotent, không listener vô hạn; budget theo nghiệp vụ | đếm reads/writes incl index, retry, receipts, aggregation |
| Cache AI không bền, quota race | cache private theo hash/version; Firestore transactional reservation theo project+day; in-memory rate limit bổ trợ không phải nguồn duy nhất | concurrent calls, 429, timeout, restart, malformed JSON |
| AI nhầm câu dịch hợp lệ | 3 trạng thái Correct/Incorrect/NeedsReview; diff không là proof; score nullable, AI advisory; tự đối chiếu offline | câu đúng khác mẫu, câu sai case, câu mơ hồ, prompt injection |
| Từ điển sai nghĩa hoặc license | Provenance từng sense; import staging; tách gói theo license; review độc lập; không publish nguồn chưa rõ quyền | manifest, license ledger, audit thực tế, lỗi Schule |
| Đồng hình, umlaut, forms | ID lemma+POS+homograph/sense ổn định, NFC, search index exact/casefold/transliteration tách biệt | Bank hai nghĩa, Maße/Masse, gegangen/gehen |
| Gói từ điển quá nặng | Shard compressed < 25 MiB, target 1–5 MiB/gói; manifest/checksum; import staging và atomic version switch | đo storage, low-end browser, interrupted download |
| Bản quyền Netzwerk neu | Chỉ map chủ đề/kapitel theo edition được xác nhận; tự biên soạn, không sao chép bài/câu/audio | provenance; B2 track riêng |
| TTS/ASR browser khác nhau | detect de-DE voice, không cam kết speech offline; transcript/text fallback; không tự bật mic | test voice unavailable, mobile, no permission |
| PWA và privacy | cache public assets riêng, không cache response auth; phân vùng UID, purge riêng tư khi logout sau cảnh báo pending; export | service worker update, account switch, storage eviction |
| Quản lý nội dung | draft/imported/reviewed/published/rejected và revision; pin bài đã làm theo content version | sửa bài không thay đổi lịch sử; import preview và rollback |
| UI thiếu chất lượng | design tokens + desktop/mobile prototype + screenshot review ở từng phase; không dùng card dashboard chung chung | 360/390/768/1280/1440, keyboard, contrast |

## Kiểm chứng công khai (không thay cho kiểm tra account/deployment)
- Firestore quota và Spark: https://firebase.google.com/docs/firestore/quotas ; https://firebase.google.com/docs/projects/billing/firebase-pricing-plans . Mốc tham khảo 1 GiB, 50k reads, 20k writes, 20k deletes/ngày và 10 GiB outbound/tháng; xác nhận database edition và hạn mức trước triển khai. Không bật Billing; không dùng managed export/TTL/PITR nếu yêu cầu billing.
- Admin SDK bypass Rules: https://firebase.google.com/docs/firestore/security/rules-conditions . Backend chịu trách nhiệm authorization; Rules deny không thay thế API tests.
- Render Free: https://render.com/docs/free ; https://render.com/docs/faq . Sleep sau 15 phút không traffic, 750 giờ workspace/tháng; ephemeral filesystem. Không dùng ping giữ thức để né chính sách. Cần đo RAM/startup và xác nhận eligibility/account.
- Cloudflare Pages: https://developers.cloudflare.com/pages/platform/limits/ . Single asset 25 MiB, kiểm tra build/file count/bandwidth; shard nhỏ có version.
- Gemini: https://ai.google.dev/gemini-api/docs/pricing ; https://ai.google.dev/gemini-api/docs/rate-limits . Free model và quota theo project/region/account, không hardcode số chưa kiểm chứng; dữ liệu free tier có thể được dùng cải thiện dịch vụ. Tắt AI cho nội dung nhạy cảm, mặc định chỉ gửi câu luyện tập khi người dùng đồng ý.
- Netzwerk neu A1–B1: https://www.klett-sprachen.de/netzwerk-neu/r-2870/605 . B2 dùng track tự biên soạn, không tuyên bố là Netzwerk neu B2.
- vnme-data: https://github.com/tecxmate/vnme-data . Repo công bố GPL-3.0 và nguồn Hồ Ngọc Đức; cần kiểm tra quyền của chính dữ liệu và điều kiện phân phối phái sinh; chưa xác nhận license compatibility. Không trộn bừa với Wiktionary.
- Kaikki: https://kaikki.org/dewiktionary/rawdata.html ; Tatoeba: https://tatoeba.org/en/downloads . Kiểm tra dump, nguồn và license theo từng sentence/audio, lưu attribution.

## Budget mô phỏng, không phải quota đã đo
Giả sử 1 người, 100 lượt review/ngày, 30 bài dịch, 20 mutations khác, 8 lần pull/dashboard x 40 docs. Mỗi mutation ước tính 4 reads + 4 writes (state/event/receipt/change hoặc summary; implementation có thể khác). 150 x 4 + 320 = 920 reads, 600 writes/ngày; cộng 20 AI calls giả định x 4 reads/writes = 1.000 reads, 680 writes. Dự phòng 2x: 2.000 reads, 1.360 writes/ngày, chưa gồm index scans, retries, deletes, auth, bandwidth. 20 calls chỉ là nhu cầu mô phỏng, không phải quota Gemini. Đo thực tế Phase 9. App cap khởi điểm đề xuất 5.000 reads/2.000 writes/ngày, AI off nếu quota chưa xác nhận; app cap không bảo đảm cloud cost nếu config sai. 150 events x 2 KiB x 365 ≈ 107 MiB raw/năm chưa gồm index, bản sao và receipts. Định kỳ export, archive có xác nhận; không xóa lịch sử tự động. Không dùng alert billing làm hard cap.

## Điểm chưa thể chốt
- Edition ISBN và mapping Kapitel thực tế, ngành Ausbildung cụ thể, mục tiêu thời lượng hằng ngày, UID/email allowlist.
- Model Gemini và RPM/TPM/RPD account, region Firestore, eligibility Render, package/version/SDK compatibility, quota/auth domains thật.
- License của từng nguồn, số lemma/sense thực tế và độ bao phủ nghĩa tiếng Việt; chưa tải dataset trong lượt soạn prompt này.
- FSRS implementation/version/parameters, import corpus QA, TTS voice support, limits theo thiết bị.
Các mục trên là gate tương ứng, không phải lý do dừng mọi việc. Dùng emulator, fixture test gắn nhãn hoặc feature flag để tiến hành các việc độc lập; không tuyên bố production complete nếu chưa có bằng chứng. Không yêu cầu bí mật trong chat.

## MVP gate
Giữ 300 từ, 15 chủ đề, 15 bài ngữ pháp, 300 câu dịch, 150 bài tập, 50 động từ như mục tiêu MVP gốc; chia delivery thành alpha (một Kapitel nhỏ, reviewed), MVP chức năng (end-to-end) và MVP nội dung (đủ số lượng có QA). Không lấy fixture/draft làm số liệu reviewed. Các module Listening/Writing/Ausbildung nâng cao ở Phase 10; PWA cơ bản, speech synthesis nếu hỗ trợ, Gemini chấm dịch ở Phase 7A và trợ lý/analyzer ở 7B, đều bắt buộc lập trình MVP. Không tạo paywall hay khóa bài tuần tự.

## Review V2 — thay đổi và quyết định
- AI: phân biệt bắt buộc tích hợp với tùy chọn sử dụng; thiếu key không được bỏ module; real provider + contract tests, live gate riêng. AI trợ lý có context tối thiểu và analyzer có span/schema kiểm chứng.
- Pedagogy: FSRS là lịch ôn, không đồng nhất với mastery. Baseline recommendation chuẩn hóa 0–1, weighting 35/30/20/15, confidence/minimum samples, cold start, đa dạng bài và override. Đây là heuristic, không nghiên cứu đã xác thực. Xem 12_LEARNING_ALGORITHMS_PROMPT.md.
- Curriculum: nhà xuất bản Klett xác nhận Netzwerk neu A1/A2/B1, có tài liệu A1 Kapitel 1–6 và 7–12; https://www.klett-sprachen.de/netzwerk-neu/r-376/605 (kiểm tra công khai 13/12/2026). Chưa xác nhận ISBN/edition người dùng, không tự đặt tên chương. B2 độc lập.
- Content: Phase 8.5 bắt buộc reviewed corpus và các lệnh audit/validate/coverage/duplicates/export/report; không đẩy việc hoàn thiện nội dung vô thời hạn. Người dùng hoặc reviewer có năng lực cần kiểm duyệt thực sự.
- UI: Phase 2 prototype tương tác 7 màn hình, 28 screenshots tối thiểu (2 viewport × 2 theme × 7), owner gate trước UI rollout. Không cần duyệt từng component.
- Storage: mô phỏng có index/metadata ở 15_DATA_RETENTION_PROMPT.md; 5 năm không dọn có thể vượt 1 GiB. Pruning cần epoch/checkpoint để tránh duplicate/resurrection; ưu tiên giữ dữ liệu học, archive có xác nhận. Không TTL/paid cron (https://firebase.google.com/docs/firestore/quotas). Gemini pricing https://ai.google.dev/gemini-api/docs/pricing kiểm tra công khai; không xác nhận quota account.
- Backlog: Placement Test và Prüfungstraining Phase 11, không làm nghẽn MVP; onboarding chọn level/Kapitel thủ công trước. Notebook Phase 6; custom session Phase 8. Roadmap 14 phases tính cả 7A,7B,8.5,11. Matrix quản lý coverage và task evidence.
- Cần owner quyết định: edition/ISBN, nghề Ausbildung, mục tiêu học/thời lượng, tài khoản allowlist, consent AI, reviewer và quy trình review, ngưỡng retention/archive/destructive action, duyệt prototype và deploy. Model/SDK/region/FSRS version là quyết định kỹ thuật dựa trên xác minh, không hỏi lại nếu không ảnh hưởng scope/cost. Chưa có code, dataset audit, real account tests hoặc screenshots sản phẩm trong kit này.
