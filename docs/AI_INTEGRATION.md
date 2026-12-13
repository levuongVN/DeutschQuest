# Gemini · chính sách sử dụng, rubric và prompt

Tài liệu này quản lý chung AI_INTEGRATION, AI_USAGE_POLICY, AI_GRADING_RUBRIC và AI_PROMPTS. 7A chấm dịch hai chiều và giải thích, 7B trợ lý và phân tích câu. Provider Gemini thật, model qua config, key chỉ backend. Cache tách UID và khóa theo model, prompt, rubric, item/version, hướng dịch. Đặt quota nguyên tử theo project/user trước mỗi lần thử, tính cả timeout mơ hồ, retry hữu hạn, circuit breaker và hủy được. Điều kiện gọi tại [ngân sách](FREE_TIER_BUDGET.md).

Đáp án reviewed và quy tắc chắc chắn được xét trước. Khi chưa đủ cơ sở, NeedsReview với score nullable và tự đối chiếu. Validate schema, độ dài, khoảng điểm 0–100, span và grammar IDs. AI chỉ tư vấn, không tự đổi mastery hoặc publish đáp án. Prompt phân cách câu người học như dữ liệu, không cho gọi tool. Chỉ gửi context tối thiểu sau consent; loại CV, PII và lịch sử toàn bộ. [Đặc tả chuyên sâu](prompt-kit/11_AI_INTEGRATION_PROMPT.md).
