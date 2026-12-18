using System.Text;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace DeutschQuest.Domain.Translation;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum TranslationDirection
{
    ViToDe,
    DeToVi
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum TranslationOutcome
{
    Correct,
    Incorrect,
    NeedsReview
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum MistakeCategory
{
    ARTICLE,
    CASE,
    CONJUGATION,
    WORD_ORDER,
    SPELLING,
    TENSE,
    PREPOSITION,
    VOCABULARY,
    CAPITALIZATION,
    MISSING_WORD
}

public sealed record WordDiffToken(string Token, string Status); // "equal" | "missing" | "extra"

public sealed record DeterministicGradeRequest(
    string ItemId,
    TranslationDirection Direction,
    string SourcePrompt,
    string UserAnswer,
    IReadOnlyList<string> AcceptedAnswers,
    IReadOnlyList<string>? PersonalVariants = null,
    string? LinkedGrammarId = null);

public sealed record DeterministicGradeResult(
    TranslationOutcome Outcome,
    int? Score,
    string MatchedRule,
    string BestReference,
    IReadOnlyList<WordDiffToken> WordDiff,
    IReadOnlyList<MistakeCategory> DetectedTags,
    string ExplanationVi,
    bool EligibleForAiAdvisory);

public sealed record MistakeRecord(
    string MistakeId,
    string ItemId,
    TranslationDirection Direction,
    string Level,
    string SourcePrompt,
    string UserAnswer,
    string ExpectedAnswer,
    IReadOnlyList<MistakeCategory> Categories,
    string ExplanationVi,
    string? LinkedGrammarId,
    bool Resolved,
    int RetryCount,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public static partial class DeterministicTranslationGrader
{
    private static readonly HashSet<string> GermanArticles = new(StringComparer.OrdinalIgnoreCase)
    {
        "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines"
    };

    [GeneratedRegex(@"[^\p{L}\p{N}\s]+", RegexOptions.CultureInvariant)]
    private static partial Regex PunctuationRegex();

    [GeneratedRegex(@"\s+", RegexOptions.CultureInvariant)]
    private static partial Regex WhitespaceRegex();

    public static string NormalizePreservingCase(string text)
    {
        var nfc = (text ?? string.Empty).Normalize(NormalizationForm.FormC).Trim();
        var noPunct = PunctuationRegex().Replace(nfc, " ");
        return WhitespaceRegex().Replace(noPunct, " ").Trim();
    }

    public static string NormalizeCaseInsensitive(string text) =>
        NormalizePreservingCase(text).ToLowerInvariant();

    public static DeterministicGradeResult Grade(DeterministicGradeRequest req)
    {
        var allAccepted = new List<string>();
        foreach (var a in req.AcceptedAnswers)
            if (!string.IsNullOrWhiteSpace(a)) allAccepted.Add(a);
        if (req.PersonalVariants is not null)
            foreach (var v in req.PersonalVariants)
                if (!string.IsNullOrWhiteSpace(v)) allAccepted.Add(v);

        var primaryRef = allAccepted.FirstOrDefault() ?? string.Empty;
        var userRaw = (req.UserAnswer ?? string.Empty).Normalize(NormalizationForm.FormC).Trim();
        if (string.IsNullOrWhiteSpace(userRaw))
        {
            return new DeterministicGradeResult(
                Outcome: TranslationOutcome.Incorrect,
                Score: 0,
                MatchedRule: "empty_answer",
                BestReference: primaryRef,
                WordDiff: BuildDiff(primaryRef, string.Empty),
                DetectedTags: [MistakeCategory.MISSING_WORD],
                ExplanationVi: "Bạn chưa nhập câu trả lời.",
                EligibleForAiAdvisory: false);
        }

        var userCase = NormalizePreservingCase(userRaw);
        var userLower = userCase.ToLowerInvariant();

        // 1. Exact NFC match (punctuation-tolerant, case & umlaut preserved)
        foreach (var accepted in allAccepted)
        {
            if (string.Equals(NormalizePreservingCase(accepted), userCase, StringComparison.Ordinal))
            {
                return new DeterministicGradeResult(
                    Outcome: TranslationOutcome.Correct,
                    Score: 100,
                    MatchedRule: "exact_accepted_variant",
                    BestReference: accepted,
                    WordDiff: BuildDiff(accepted, userRaw),
                    DetectedTags: [],
                    ExplanationVi: "Chính xác hoàn toàn theo đáp án hợp lệ!",
                    EligibleForAiAdvisory: false);
            }
        }

        // 2. Case-insensitive match:
        //    - For DE -> VI: capitalization differences are acceptable -> Correct
        //    - For VI -> DE: German nouns must be capitalized -> NeedsReview with CAPITALIZATION tag
        foreach (var accepted in allAccepted)
        {
            if (string.Equals(NormalizeCaseInsensitive(accepted), userLower, StringComparison.Ordinal))
            {
                if (req.Direction == TranslationDirection.DeToVi)
                {
                    return new DeterministicGradeResult(
                        Outcome: TranslationOutcome.Correct,
                        Score: 100,
                        MatchedRule: "case_insensitive_vi",
                        BestReference: accepted,
                        WordDiff: BuildDiff(accepted, userRaw),
                        DetectedTags: [],
                        ExplanationVi: "Chính xác theo đáp án tiếng Việt!",
                        EligibleForAiAdvisory: false);
                }

                return new DeterministicGradeResult(
                    Outcome: TranslationOutcome.NeedsReview,
                    Score: null,
                    MatchedRule: "german_capitalization_diff",
                    BestReference: accepted,
                    WordDiff: BuildDiff(accepted, userRaw),
                    DetectedTags: [MistakeCategory.CAPITALIZATION],
                    ExplanationVi: "Đúng từ và trật tự nhưng khác chữ viết hoa tiếng Đức (danh từ và đầu câu cần viết hoa).",
                    EligibleForAiAdvisory: true);
            }
        }

        // 3. Find closest reference by token overlap
        var bestRef = primaryRef;
        double bestOverlap = -1;
        foreach (var accepted in allAccepted)
        {
            var overlap = ComputeOverlap(accepted, userRaw);
            if (overlap > bestOverlap)
            {
                bestOverlap = overlap;
                bestRef = accepted;
            }
        }

        var diff = BuildDiff(bestRef, userRaw);
        var tags = DetectCertainTags(bestRef, userRaw, req.Direction);

        // If high token overlap (>= 0.55) or same tokens in different order -> NeedsReview (never falsely mark valid alternative as wrong!)
        if (bestOverlap >= 0.55)
        {
            return new DeterministicGradeResult(
                Outcome: TranslationOutcome.NeedsReview,
                Score: null,
                MatchedRule: "partial_overlap_needs_review",
                BestReference: bestRef,
                WordDiff: diff,
                DetectedTags: tags.Count > 0 ? tags : [MistakeCategory.WORD_ORDER],
                ExplanationVi: "Câu của bạn có thể là cách diễn đạt khác hoặc sai lệch nhỏ. Hãy đối chiếu diff bên dưới hoặc nhờ AI nhận xét (tư vấn).",
                EligibleForAiAdvisory: true);
        }

        return new DeterministicGradeResult(
            Outcome: TranslationOutcome.Incorrect,
            Score: 0,
            MatchedRule: "low_overlap_incorrect",
            BestReference: bestRef,
            WordDiff: diff,
            DetectedTags: tags.Count > 0 ? tags : [MistakeCategory.VOCABULARY],
            ExplanationVi: "Câu trả lời chưa khớp nghĩa hoặc thiếu thành phần chính so với đáp án mẫu.",
            EligibleForAiAdvisory: true);
    }

    private static double ComputeOverlap(string reference, string user)
    {
        var refTokens = NormalizeCaseInsensitive(reference).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var userTokens = NormalizeCaseInsensitive(user).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (refTokens.Length == 0 || userTokens.Length == 0) return 0;

        var userSet = new HashSet<string>(userTokens, StringComparer.Ordinal);
        int matched = refTokens.Count(t => userSet.Contains(t));
        return (double)matched / Math.Max(refTokens.Length, userTokens.Length);
    }

    private static IReadOnlyList<WordDiffToken> BuildDiff(string reference, string user)
    {
        var refTokens = NormalizePreservingCase(reference).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var userTokens = NormalizePreservingCase(user).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var userLowerSet = new HashSet<string>(userTokens.Select(t => t.ToLowerInvariant()), StringComparer.Ordinal);
        var refLowerSet = new HashSet<string>(refTokens.Select(t => t.ToLowerInvariant()), StringComparer.Ordinal);

        var tokens = new List<WordDiffToken>();
        foreach (var rt in refTokens)
        {
            tokens.Add(new WordDiffToken(rt, userLowerSet.Contains(rt.ToLowerInvariant()) ? "equal" : "missing"));
        }
        foreach (var ut in userTokens)
        {
            if (!refLowerSet.Contains(ut.ToLowerInvariant()))
                tokens.Add(new WordDiffToken(ut, "extra"));
        }
        return tokens;
    }

    private static List<MistakeCategory> DetectCertainTags(string reference, string user, TranslationDirection dir)
    {
        var tags = new List<MistakeCategory>();
        var refTokens = NormalizeCaseInsensitive(reference).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var userTokens = NormalizeCaseInsensitive(user).Split(' ', StringSplitOptions.RemoveEmptyEntries);

        if (dir == TranslationDirection.ViToDe)
        {
            var refArt = refTokens.Where(t => GermanArticles.Contains(t)).ToList();
            var userArt = userTokens.Where(t => GermanArticles.Contains(t)).ToList();
            if (refArt.Count > 0 && !refArt.SequenceEqual(userArt))
            {
                tags.Add(MistakeCategory.ARTICLE);
            }
        }

        if (userTokens.Length + 2 <= refTokens.Length)
        {
            tags.Add(MistakeCategory.MISSING_WORD);
        }

        var refSorted = refTokens.OrderBy(x => x, StringComparer.Ordinal).ToArray();
        var userSorted = userTokens.OrderBy(x => x, StringComparer.Ordinal).ToArray();
        if (refSorted.SequenceEqual(userSorted) && !refTokens.SequenceEqual(userTokens))
        {
            tags.Add(MistakeCategory.WORD_ORDER);
        }

        return tags;
    }
}
