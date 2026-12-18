using System.Text.Json;
using System.Text.RegularExpressions;
using DeutschQuest.Domain.Translation;

namespace DeutschQuest.Domain.AI;

public sealed class GeminiOptions
{
    public const string SectionName = "Gemini";

    public bool Enabled { get; set; } = true;
    public string? ApiKey { get; set; }
    public string Model { get; set; } = "gemini-flash-lite-latest";
    public string BaseUrl { get; set; } = "https://generativelanguage.googleapis.com/v1beta";
    public int TimeoutSeconds { get; set; } = 12;
    public int MaxRetries { get; set; } = 1;
    public int DailyProjectLimit { get; set; } = 100;
    public int DailyUserLimit { get; set; } = 30;
    public int CircuitBreakerFailureThreshold { get; set; } = 3;
    public int CircuitBreakerCooldownSeconds { get; set; } = 120;
}

public sealed record AiGradingPromptRequest(
    string Uid,
    string ItemId,
    TranslationDirection Direction,
    string SourcePrompt,
    string LearnerAnswer,
    IReadOnlyList<string> ReferenceAnswers,
    IReadOnlyList<string> ValidGrammarIds,
    bool ConsentGranted,
    string PromptVersion = "dq-grade-v1",
    string RubricVersion = "dq-rubric-v1");

public sealed record AiGradingFeedbackDto(
    int? Score,
    string AdvisoryOutcome, // "Correct" | "NeedsReview" | "Incorrect"
    string CorrectedSentence,
    string? NaturalAlternative,
    string ExplanationVi,
    IReadOnlyList<MistakeCategory> ErrorTags,
    IReadOnlyList<string> GrammarRefs,
    bool IsAdvisoryOnly,
    bool FromCache,
    string ModelUsed,
    string? FallbackReason = null);

public sealed record AiQuotaStatusDto(
    bool Enabled,
    bool Configured,
    string Model,
    int UserUsedToday,
    int UserLimitDaily,
    int ProjectUsedToday,
    int ProjectLimitDaily,
    DateTimeOffset ResetAtUtc,
    bool CircuitBreakerOpen,
    string StatusMessageVi);

public sealed record AiRawProviderResult(
    bool Success,
    string? RawJsonText,
    int HttpStatusCode,
    string? ErrorCode,
    string? ErrorMessage);

public interface IAiProvider
{
    bool IsConfigured { get; }
    string ModelName { get; }
    Task<AiRawProviderResult> GenerateStructuredJsonAsync(
        string systemInstruction,
        string userPrompt,
        CancellationToken ct);
}

public static partial class AiResponseValidator
{
    [GeneratedRegex(@"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", RegexOptions.CultureInvariant)]
    private static partial Regex EmailRegex();

    [GeneratedRegex(@"\+?\d[\d\s\-()]{7,}\d", RegexOptions.CultureInvariant)]
    private static partial Regex PhoneRegex();

    public static string RedactPii(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        var s = EmailRegex().Replace(input, "[REDACTED_EMAIL]");
        s = PhoneRegex().Replace(s, "[REDACTED_PHONE]");
        return s.Length > 800 ? s[..800] : s;
    }

    public static (bool Valid, AiGradingFeedbackDto? Feedback, string? Error) ValidateAndParse(
        string rawJson,
        IReadOnlyList<string> validGrammarIds,
        string modelUsed)
    {
        if (string.IsNullOrWhiteSpace(rawJson))
            return (false, null, "Phản hồi AI rỗng.");

        try
        {
            using var doc = JsonDocument.Parse(rawJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
                return (false, null, "Phản hồi AI không phải JSON object.");

            int? score = null;
            if (root.TryGetProperty("score", out var scoreEl) && scoreEl.ValueKind == JsonValueKind.Number)
            {
                var val = scoreEl.GetInt32();
                if (val < 0 || val > 100)
                    return (false, null, $"Điểm AI nằm ngoài khoảng 0..100: {val}.");
                score = val;
            }

            var outcome = root.TryGetProperty("advisoryOutcome", out var outEl) && outEl.ValueKind == JsonValueKind.String
                ? outEl.GetString() ?? "NeedsReview"
                : "NeedsReview";
            if (outcome is not ("Correct" or "NeedsReview" or "Incorrect"))
                outcome = "NeedsReview";

            var corrected = root.TryGetProperty("correctedSentence", out var corrEl) && corrEl.ValueKind == JsonValueKind.String
                ? (corrEl.GetString() ?? string.Empty).Trim()
                : string.Empty;
            if (corrected.Length > 500) corrected = corrected[..500];

            var natural = root.TryGetProperty("naturalAlternative", out var natEl) && natEl.ValueKind == JsonValueKind.String
                ? (natEl.GetString() ?? string.Empty).Trim()
                : null;
            if (natural is { Length: > 500 }) natural = natural[..500];

            var explanation = root.TryGetProperty("explanationVi", out var expEl) && expEl.ValueKind == JsonValueKind.String
                ? (expEl.GetString() ?? string.Empty).Trim()
                : string.Empty;
            if (string.IsNullOrWhiteSpace(explanation))
                return (false, null, "Thiếu trường explanationVi trong phản hồi AI.");
            if (explanation.Length > 1200) explanation = explanation[..1200];

            var tags = new List<MistakeCategory>();
            if (root.TryGetProperty("errorTags", out var tagsEl) && tagsEl.ValueKind == JsonValueKind.Array)
            {
                foreach (var t in tagsEl.EnumerateArray())
                {
                    if (t.ValueKind == JsonValueKind.String &&
                        Enum.TryParse<MistakeCategory>(t.GetString(), ignoreCase: true, out var cat) &&
                        !tags.Contains(cat))
                    {
                        tags.Add(cat);
                    }
                }
            }

            // Strictly filter grammarRefs to verified/known grammar IDs only!
            var allowedGrammar = new HashSet<string>(validGrammarIds, StringComparer.Ordinal);
            var refs = new List<string>();
            if (root.TryGetProperty("grammarRefs", out var refsEl) && refsEl.ValueKind == JsonValueKind.Array)
            {
                foreach (var r in refsEl.EnumerateArray())
                {
                    var id = r.ValueKind == JsonValueKind.String ? r.GetString() : null;
                    if (!string.IsNullOrWhiteSpace(id) && allowedGrammar.Contains(id) && !refs.Contains(id))
                    {
                        refs.Add(id);
                    }
                }
            }

            return (true, new AiGradingFeedbackDto(
                Score: score,
                AdvisoryOutcome: outcome,
                CorrectedSentence: corrected,
                NaturalAlternative: string.IsNullOrWhiteSpace(natural) ? null : natural,
                ExplanationVi: explanation,
                ErrorTags: tags,
                GrammarRefs: refs,
                IsAdvisoryOnly: true,
                FromCache: false,
                ModelUsed: modelUsed), null);
        }
        catch (JsonException ex)
        {
            return (false, null, $"JSON từ AI không hợp lệ: {ex.Message}");
        }
    }
}
