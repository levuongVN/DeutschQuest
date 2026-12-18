# Gemini · chính sách sử dụng, rubric và prompt

Tài liệu này quản lý chung AI_INTEGRATION, AI_USAGE_POLICY, AI_GRADING_RUBRIC và AI_PROMPTS. 7A chấm dịch hai chiều và giải thích, 7B trợ lý và phân tích câu. Provider Gemini thật, model qua config, key chỉ backend. Cache tách UID và khóa theo model, prompt, rubric, item/version, hướng dịch. Đặt quota nguyên tử theo project/user trước mỗi lần thử, tính cả timeout mơ hồ, retry hữu hạn, circuit breaker và hủy được. Điều kiện gọi tại [ngân sách](FREE_TIER_BUDGET.md).

Đáp án reviewed và quy tắc chắc chắn được xét trước. Khi chưa đủ cơ sở, NeedsReview với score nullable và tự đối chiếu. Validate schema, độ dài, khoảng điểm 0–100, span và grammar IDs. AI chỉ tư vấn, không tự đổi mastery hoặc publish đáp án. Prompt phân cách câu người học như dữ liệu, không cho gọi tool. Chỉ gửi context tối thiểu sau consent; loại CV, PII và lịch sử toàn bộ. [Đặc tả chuyên sâu](prompt-kit/11_AI_INTEGRATION_PROMPT.md).

## Trạng thái triển khai Phase 7A (18/12/2026)
- **Software-ready (`DONE & VERIFIED`):**
  - Provider thật [GeminiProvider.cs](../backend/DeutschQuest.Infrastructure/AI/GeminiProvider.cs) gọi Google Generative Language API (`x-goog-api-key` header, `responseMimeType: "application/json"`, không truyền key qua URL, không gọi tool, fail-closed không fallback trả phí).
  - [AiModels.cs](../backend/DeutschQuest.Domain/AI/AiModels.cs) (`AiResponseValidator` kiểm `score 0..100`, lọc `grammarRefs` theo allowlist, redact email/SĐT) & [TranslationAiServices.cs](../backend/DeutschQuest.Application/Services/TranslationAiServices.cs) (`AiQuotaService` đặt chỗ nguyên tử trước từng lần thử kể cả retry + circuit breaker, `AiResultCache` tách theo UID, `AiGradingService` không gọi AI cho kết quả `Correct` tất định).
  - Frontend [TranslationPage.tsx](../frontend/src/features/translation/TranslationPage.tsx) có checkbox consent tường minh, hiển thị hạn mức nội bộ và fallback an toàn sang chấm tất định / tự đối chiếu khi offline hoặc chưa có `GEMINI_API_KEY`.
- **Live Gemini Integration (`A07` / `P07A-05`):** **`BLOCKED`** — chưa nạp `GEMINI_API_KEY` thật vào môi trường; tuyệt đối không đánh dấu Integration-ready bằng test double. Chi phí thực tế: `0 VND`.

## Trạng thái triển khai Phase 7B (18/12/2026)
- **Software-ready (`DONE & VERIFIED`):**
  - [AssistantModels.cs](../backend/DeutschQuest.Domain/AI/AssistantModels.cs) & [AiAssistantService.cs](../backend/DeutschQuest.Application/Services/AiAssistantService.cs): đủ 10 `AssistantIntent` (`ExplainWord`..`VietnameseQa`), ngữ cảnh tối thiểu (`ActiveLevel`/`ActiveKapitelId`/`CurrentWord`/`CurrentTopic`/`RecentErrorTag`, không gửi full DB), redact PII, mọi bản nháp sinh ra gắn `IsDraftOnly=true` (không tự publish).
  - `SentenceSpanValidator`: kiểm offset UTF-16 chính xác (giữ umlaut/ß), chặn overlap/out-of-bounds, lọc `linkedGrammarId` theo allowlist, kèm bộ phân tích offline `AnalyzeOfflineFallback` cho câu mẫu `Gestern habe ich meinem Freund ein Buch geschenkt.` và câu bất kỳ.
  - Frontend [AiAssistantPage.tsx](../frontend/src/features/ai/AiAssistantPage.tsx) (`/ai-studio`): 10 chế độ trợ lý + Sentence Analyzer có nhãn màu kèm chữ, lưu sang `/notebook` và chuyển thành bản nháp Flashcard.
- **Live Gemini Smoke (`P07B-05` / `A07`):** **`BLOCKED`** — chưa nạp `GEMINI_API_KEY` thật (chủ dự án chọn dùng API key Free Tier thay vì chạy model local trên Mac).
