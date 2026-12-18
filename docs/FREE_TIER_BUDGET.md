# Ngân sách 0 VNĐ/tháng · Cập nhật Phase 3 (18/12/2026)

**Chi phí thực tế đã phát sinh đến cuối Phase 3:** **0 VNĐ**. Toàn bộ kiểm thử Phase 3 chạy trên Firebase Local Emulators (`auth` + `firestore`), `.NET 10` cục bộ và Docker cục bộ. Chưa tạo dự án Firebase Hosted, chưa bật Blaze/billing, chưa deploy Render hay Cloudflare Pages, chưa gọi Gemini thật.

## 1. Hạn mức công bố vs Trạng thái xác minh tài khoản
| Dịch vụ | Hạn mức công bố chính thức | Trạng thái tài khoản DeutschQuest |
|---|---|---|
| **Cloudflare Pages Free** | 500 build/tháng, 1 đồng thời, 20.000 tệp/site, tối đa 25 MiB/asset ([Cloudflare](https://developers.cloudflare.com/pages/platform/limits/)). | **Chưa xác minh tài khoản (chưa deploy).** Đã kiểm soát asset thực tế: toàn bộ frontend build `~1.28 MiB` precache, dictionary alpha 7 shard từ 31–183 KiB (`<< 25 MiB`). |
| **Render Free Docker** | 750 instance-hour/workspace/tháng (chia sẻ), ngủ sau 15 phút rảnh, cold start ~1 phút, filesystem tạm ([Render](https://render.com/docs/free)). | **Chưa xác minh tài khoản (chưa deploy).** Đã cài cold-start banner UI (>2.5s), không lưu backup trên đĩa tạm, `/health` không ping DB/AI. |
| **Firebase Spark + Firestore Standard** | 1 DB miễn phí/project, 1 GiB lưu trữ, 50.000 reads, 20.000 writes, 20.000 deletes/ngày, 10 GiB egress/tháng; không cần thẻ tín dụng ([Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)). | **Emulator-ready (chưa tạo Hosted project).** Toàn bộ dữ liệu cá nhân đi qua `.NET API`, `firestore.rules` default-deny client, không TTL/PITR/managed backup trả phí. |
| **Gemini Developer API Free Tier** | Hỗ trợ vùng Việt Nam, có Free Tier cho các model Flash/Flash-Lite ([Pricing](https://ai.google.dev/gemini-api/docs/pricing)). | **BLOCKED (chưa xác minh tài khoản/quota/consent).** Phase 3 chưa gọi AI; yêu cầu bắt buộc tích hợp Gemini thật ở Phase 7A/7B giữ nguyên không đổi. |

## 2. Dự toán dung lượng 1 / 3 / 5 năm (Phân biệt số đo thực tế Phase 3 vs Estimate)
- **Số đo thực tế tại Phase 3 (JSON payloads thực tế từ API/Emulator):**
  - `users/{uid}/settings/main` (1 document): **~0,55 KiB** (550 bytes JSON chuẩn).
  - `users/{uid}/operationReceipts/{opId}` (1 document): **~0,30 KiB**.
  - `users/{uid}/syncChanges/{changeId}` (1 document settings snapshot): **~0,75 KiB**.
  - `BackupEnvelope` (Phase 3 settings + retention + metadata): **~1,4 KiB** (dưới giới hạn 256 KiB rất xa).
  - Giao dịch `PUT /profile/settings` hoặc `POST /sync/push` (1 op): **3 reads / 4 writes / 0 deletes** (đọc retention, receipt, settings/entity; ghi settings/entity, syncChange, receipt, device watermark).
- **Ước tính dài hạn (Estimate — khi Phase 5–8 tạo lịch sử học ~150 mutation/ngày):**
  - Giả định mỗi mutation gồm ~2 KiB lịch sử học + ~1,05 KiB sync metadata (`receipt` + `change` đo thực tế), hệ số index/overhead Firestore `1,5×`:
    - **Giữ nguyên toàn bộ (không compact metadata):** 1 năm `~245 MiB` · 3 năm `~735 MiB` · 5 năm `~1.225 MiB` (có thể vượt 1 GiB Spark vào năm thứ 5 nếu không compact metadata).
    - **Khi chủ dự án xác nhận compact riêng sync metadata sau 180 ngày** (giữ nguyên 100% lịch sử học): 1 năm `~192 MiB` · 3 năm `~488 MiB` · 5 năm `~784 MiB` (an toàn dưới ngưỡng 1 GiB Spark).
  - *Lưu ý:* Số liệu 1/3/5 năm là ước tính trước telemetry sản xuất; cần đối chiếu lại trên Firestore Console sau khi có dữ liệu thật ở Phase 8/9.
