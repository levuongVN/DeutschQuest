# Thuật toán học

Tài liệu chung cho LEARNING_ALGORITHMS, RECOMMENDATION_ENGINE và EXERCISE_GENERATOR. Khóa kỹ năng riêng theo từ (`cardId = {wordId}::{skill}`), loại sự kiện, version, nguồn chứng cứ, mức trợ giúp và độ tin cậy. FSRS dùng rating `Again` / `Hard` / `Good` / `Easy`. Dữ liệu thưa hiển thị chưa đủ chứng cứ (`n/3 lượt`). Hai lần đúng hoặc điểm AI đơn lẻ chưa đủ để kết luận thành thạo.

## Phase 5 · Đã triển khai & kiểm chứng đối xứng Backend (.NET 10) ↔ Frontend (TypeScript)
- **FSRS-5 Reference Scheduler (`fsrs-5-ref-v1`):**
  - Backend: [FsrsScheduler.cs](../backend/DeutschQuest.Domain/Learning/FsrsScheduler.cs) · Frontend: [fsrsClient.ts](../frontend/src/lib/fsrsClient.ts).
  - 19 tham số chuẩn `w0..w18`, tính toán hoàn toàn theo UTC (an toàn DST), tách riêng 7 kỹ năng (`Meaning`, `Article`, `Plural`, `Spelling`, `Conjugation`, `TranslationDeVi`, `TranslationViDe`).
  - `ReplayCanonical` sắp xếp sự kiện theo `(OccurredAtUtc, EventId)` và khử trùng theo `EventId` — bảo đảm thứ tự nhận mạng đảo lộn hay mất ACK gửi lại đều ra đúng 1 trạng thái FSRS duy nhất (đã kiểm chứng golden vectors 100% khớp nhau giữa C# và TS).
- **ExerciseGenerator xác định (`exgen-v1.0.0`, 0 AI):**
  - Backend: [ExerciseGenerator.cs](../backend/DeutschQuest.Domain/Learning/ExerciseGenerator.cs) · Frontend: [exerciseGenerator.ts](../frontend/src/lib/exerciseGenerator.ts).
  - Lọc cứng: chỉ chấp nhận nguồn `Reviewed` hoặc `Personal` (từ chối tuyệt đối `Imported`/`Draft` chưa duyệt).
  - Không bao giờ bịa hình thái thiếu (`article`, `plural`, `auxiliary`, `partizipII`); chế độ không có mục hợp lệ bị vô hiệu hóa trung thực trên UI.
  - MCQ loại bỏ `synonyms` và `acceptedVariants` khỏi tập distractor; bỏ qua câu MCQ nếu không đủ 3 distractor hợp lệ; dùng PRNG xác định theo `seed`.

## Phase 8 · Đã triển khai & kiểm chứng đối xứng Backend (.NET 10) ↔ Frontend (TypeScript)
- **MasteryEngine & WeaknessDetection ([LearningAnalyticsModels.cs](../backend/DeutschQuest.Domain/Analytics/LearningAnalyticsModels.cs) ↔ [learningAnalytics.ts](../frontend/src/lib/learningAnalytics.ts)):**
  - Yêu cầu tối thiểu `3` sự kiện xác nhận (`InsufficientEvidence` khi `< 3`, không bao giờ đánh dấu thành thạo từ 1–2 lần đúng hoặc chỉ bằng AI; không bao giờ đánh dấu *Unknown* là *Weak*).
  - Trọng số suy giảm theo độ mới (`exp(-days/30)`) và phạt trợ giúp (`hintsUsed`); tách điểm yếu riêng theo từng cặp `(wordId, skill)` (ví dụ `Apfel` yếu `Article` nhưng mạnh `Meaning`).
- **RecommendationEngine & DailyLearningPlan (0 AI, cấu hình được):**
  - Trọng số chuẩn hóa mặc định `35 / 30 / 20 / 15` (`Weakness`, `ForgettingRisk`, `LevelFit`, `UserGoal`), cho phép người học chuyển preset ngay trên Dashboard và giải thích rõ lý do tiếng Việt; hỗ trợ chế độ Cold Start an toàn theo Kapitel hiện tại.
- **GamificationLedger (Idempotent, 0 tiền thật):**
  - Chống cộng trùng XP/Münzen theo `eventId`, Streak theo lịch ngày tường minh + tự động tiêu thụ Streak Freeze khi lỡ 1 ngày, mua trang phục Cáo Fritz nguyên tử không bao giờ âm số dư.
