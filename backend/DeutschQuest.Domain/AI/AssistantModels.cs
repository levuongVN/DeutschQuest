using System.Text.Json;

using System.Text.Json.Serialization;

namespace DeutschQuest.Domain.AI;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum AssistantIntent
{
    ExplainWord,
    ExplainGrammar,
    CompareNearSynonyms,
    CheckNaturalness,
    AnalyzeSyntax,
    ExplainErrorReason,
    SuggestRelatedLessons,
    GenerateExerciseDraft,
    GenerateTranslationDraft,
    VietnameseQa
}

public sealed record AssistantMinimalContext(
    string? ActiveLevel = null,
    string? ActiveKapitelId = null,
    string? CurrentWord = null,
    string? CurrentTopic = null,
    string? RecentErrorTag = null);

public sealed record AssistantApiRequest(
    AssistantIntent Intent,
    string UserQuery,
    AssistantMinimalContext? Context,
    IReadOnlyList<string>? ValidGrammarIds,
    bool ConsentGranted);

public sealed record AssistantDraftItem(
    string DraftType, // "exercise" | "translation"
    string Prompt,
    string SuggestedAnswer,
    string NoteVi,
    bool IsDraftOnly = true);

public sealed record AssistantApiResponse(
    AssistantIntent Intent,
    string AnswerVi,
    IReadOnlyList<string> GrammarRefs,
    IReadOnlyList<AssistantDraftItem> Drafts,
    bool IsAdvisoryOnly,
    bool FromCache,
    string ModelUsed,
    AiQuotaStatusDto AiQuota,
    string? FallbackReason = null);

public sealed record SentenceSpanDto(
    int StartOffset,
    int EndOffset,
    string Surface,
    string Lemma,
    string Role,            // "Time" | "VerbV2" | "Subject" | "DativObject" | "AkkusativObject" | "PartizipII" | "Prepositional" | "Token"
    string GrammaticalCase, // "Nominativ" | "Dativ" | "Akkusativ" | "Genitiv" | "None"
    string ExplanationVi,
    string? LinkedGrammarId = null);

public sealed record SentenceAnalyzeApiRequest(
    string Sentence,
    IReadOnlyList<string>? ValidGrammarIds,
    bool RequestAi,
    bool ConsentGranted);

public sealed record SentenceAnalysisDto(
    string Sentence,
    string WordOrderSummaryVi,
    IReadOnlyList<SentenceSpanDto> Spans,
    IReadOnlyList<string> GrammarRefs,
    string? UncertaintyNoteVi,
    bool IsAdvisoryOnly,
    bool FromCache,
    string ModelUsed,
    AiQuotaStatusDto? AiQuota = null,
    string? FallbackReason = null);

public static class SentenceSpanValidator
{
    /// <summary>
    /// Validates span offsets against the exact UTF-16 sentence string (preserving umlauts/ß),
    /// rejects out-of-bounds or overlapping spans, and filters grammar links against the allowlist.
    /// </summary>
    public static (bool Valid, IReadOnlyList<SentenceSpanDto> CleanSpans, IReadOnlyList<string> Errors) ValidateSpans(
        string sentence,
        IEnumerable<SentenceSpanDto> rawSpans,
        IReadOnlyList<string> validGrammarIds)
    {
        var errors = new List<string>();
        var allowedGrammar = new HashSet<string>(validGrammarIds, StringComparer.Ordinal);
        var ordered = rawSpans.OrderBy(s => s.StartOffset).ThenBy(s => s.EndOffset).ToList();
        var clean = new List<SentenceSpanDto>();
        int lastEnd = 0;

        foreach (var sp in ordered)
        {
            if (sp.StartOffset < 0 || sp.EndOffset > sentence.Length || sp.StartOffset >= sp.EndOffset)
            {
                errors.Add($"Offset span không hợp lệ [{sp.StartOffset}..{sp.EndOffset}] cho câu dài {sentence.Length}.");
                continue;
            }

            if (sp.StartOffset < lastEnd)
            {
                errors.Add($"Span chồng lấn tại vị trí {sp.StartOffset} (trước đó kết thúc ở {lastEnd}).");
                continue;
            }

            var exactSlice = sentence[sp.StartOffset..sp.EndOffset];
            var safeGrammar = !string.IsNullOrWhiteSpace(sp.LinkedGrammarId) && allowedGrammar.Contains(sp.LinkedGrammarId)
                ? sp.LinkedGrammarId
                : null;

            clean.Add(sp with
            {
                Surface = exactSlice,
                LinkedGrammarId = safeGrammar
            });
            lastEnd = sp.EndOffset;
        }

        return (errors.Count == 0 && clean.Count > 0, clean, errors);
    }

    public static SentenceAnalysisDto AnalyzeOfflineFallback(
        string rawSentence,
        IReadOnlyList<string> validGrammarIds,
        string? fallbackReason = null)
    {
        var sentence = (rawSentence ?? string.Empty).Trim();
        var allowedGrammar = new HashSet<string>(validGrammarIds, StringComparer.Ordinal);
        string? RefIfAllowed(string id) => allowedGrammar.Contains(id) ? id : null;

        // Canonical MVP showcase example from PHASE_07B.md
        if (sentence.Equals("Gestern habe ich meinem Freund ein Buch geschenkt.", StringComparison.OrdinalIgnoreCase) ||
            sentence.Equals("Gestern habe ich meinem Freund ein Buch geschenkt", StringComparison.OrdinalIgnoreCase))
        {
            var specs = new (string Phrase, string Lemma, string Role, string Case, string Expl, string? Gram)[]
            {
                ("Gestern", "gestern", "Time", "None", "Trạng ngữ chỉ thời gian đứng ở vị trí 1 (Vorfeld), khiến chủ ngữ đảo ra sau động từ.", "gram_v2"),
                ("habe", "haben", "VerbV2", "None", "Trợ động từ chia ở ngôi ich, luôn cố định ở vị trí 2 (V2) trong câu trần thuật.", "gram_perfekt"),
                ("ich", "ich", "Subject", "Nominativ", "Chủ ngữ ở cách 1 (Nominativ), đứng ngay sau động từ khi Vorfeld đã có trạng ngữ.", "gram_v2"),
                ("meinem Freund", "der Freund", "DativObject", "Dativ", "Tân ngữ gián tiếp (người nhận) ở cách 3 (Dativ): mein → meinem.", "gram_dativ"),
                ("ein Buch", "das Buch", "AkkusativObject", "Akkusativ", "Tân ngữ trực tiếp (vật được tặng) ở cách 4 (Akkusativ): das Buch → ein Buch.", "gram_akk"),
                ("geschenkt", "schenken", "PartizipII", "None", "Phân từ II (Partizip II) tạo khung câu Perfekt, đặt ở cuối câu (Satzklammer).", "gram_perfekt")
            };

            var spans = new List<SentenceSpanDto>();
            int cursor = 0;
            foreach (var s in specs)
            {
                var idx = sentence.IndexOf(s.Phrase, cursor, StringComparison.OrdinalIgnoreCase);
                if (idx >= 0)
                {
                    spans.Add(new SentenceSpanDto(
                        idx, idx + s.Phrase.Length, sentence[idx..(idx + s.Phrase.Length)],
                        s.Lemma, s.Role, s.Case, s.Expl, RefIfAllowed(s.Gram ?? "")));
                    cursor = idx + s.Phrase.Length;
                }
            }

            var refs = spans.Select(x => x.LinkedGrammarId).Where(x => x is not null).Cast<string>().Distinct().ToList();
            return new SentenceAnalysisDto(
                Sentence: sentence,
                WordOrderSummaryVi: "Cấu trúc Perfekt đảo ngữ (Satzklammer): Trạng ngữ thời gian (V1) → Trợ động từ haben (V2) → Chủ ngữ (Nominativ) → Dativ (người nhận) → Akkusativ (vật) → Partizip II (cuối câu).",
                Spans: spans,
                GrammarRefs: refs,
                UncertaintyNoteVi: null,
                IsAdvisoryOnly: true,
                FromCache: false,
                ModelUsed: "offline-curated-analyzer-v1",
                FallbackReason: fallbackReason);
        }

        // Generic safe offline token analyzer (never fabricates uncertain case labels!)
        var genericSpans = new List<SentenceSpanDto>();
        int pos = 0;
        while (pos < sentence.Length)
        {
            while (pos < sentence.Length && char.IsWhiteSpace(sentence[pos])) pos++;
            if (pos >= sentence.Length) break;
            int start = pos;
            while (pos < sentence.Length && !char.IsWhiteSpace(sentence[pos]) && !char.IsPunctuation(sentence[pos])) pos++;
            if (pos == start) { pos++; continue; }

            var surface = sentence[start..pos];
            var lower = surface.ToLowerInvariant();
            var (role, gCase, expl) = lower switch
            {
                "ich" or "du" or "er" or "sie" or "es" or "wir" or "ihr" => ("Subject", "Nominativ", "Đại từ nhân xưng thường làm chủ ngữ (Nominativ)."),
                "dem" or "einem" or "meinem" or "mit" or "bei" or "nach" => ("DativObject", "Dativ", "Dấu hiệu cách 3 (Dativ)."),
                "den" or "einen" or "meinen" or "für" or "ohne" => ("AkkusativObject", "Akkusativ", "Dấu hiệu cách 4 (Akkusativ)."),
                "habe" or "hast" or "hat" or "bin" or "bist" or "ist" or "kann" or "muss" => ("VerbV2", "None", "Động từ chia / trợ động từ thường đứng ở vị trí 2 (V2)."),
                _ => ("Token", "None", "Từ trong câu — chạm để tra từ điển offline hoặc bật Gemini để phân tích sâu hơn.")
            };

            genericSpans.Add(new SentenceSpanDto(start, pos, surface, lower, role, gCase, expl, null));
        }

        return new SentenceAnalysisDto(
            Sentence: sentence,
            WordOrderSummaryVi: "Phân tích sơ bộ offline theo từ vựng & dấu hiệu mạo từ/động từ. Bật Gemini Free Tier để phân tích sâu vai trò từng cụm từ.",
            Spans: genericSpans,
            GrammarRefs: RefIfAllowed("gram_v2") is string g ? [g] : [],
            UncertaintyNoteVi: "Chế độ offline chỉ gắn nhãn các dấu hiệu chắc chắn; các cụm từ phức tạp được đánh dấu trung tính để tránh suy diễn sai.",
            IsAdvisoryOnly: true,
            FromCache: false,
            ModelUsed: "offline-curated-analyzer-v1",
            FallbackReason: fallbackReason);
    }

    public static (bool Valid, SentenceAnalysisDto? Analysis, string? Error) ParseAiSentenceAnalysis(
        string rawJson,
        string originalSentence,
        IReadOnlyList<string> validGrammarIds,
        string modelUsed)
    {
        try
        {
            using var doc = JsonDocument.Parse(rawJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
                return (false, null, "Phản hồi phân tích câu không phải JSON object.");

            var summary = root.TryGetProperty("wordOrderSummaryVi", out var sumEl) && sumEl.ValueKind == JsonValueKind.String
                ? sumEl.GetString() ?? string.Empty
                : string.Empty;
            if (string.IsNullOrWhiteSpace(summary))
                return (false, null, "Thiếu wordOrderSummaryVi.");

            var rawSpans = new List<SentenceSpanDto>();
            if (root.TryGetProperty("spans", out var spansEl) && spansEl.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in spansEl.EnumerateArray())
                {
                    if (!el.TryGetProperty("startOffset", out var sEl) || !el.TryGetProperty("endOffset", out var eEl))
                        continue;
                    rawSpans.Add(new SentenceSpanDto(
                        StartOffset: sEl.GetInt32(),
                        EndOffset: eEl.GetInt32(),
                        Surface: el.TryGetProperty("surface", out var sf) ? sf.GetString() ?? "" : "",
                        Lemma: el.TryGetProperty("lemma", out var lm) ? lm.GetString() ?? "" : "",
                        Role: el.TryGetProperty("role", out var rl) ? rl.GetString() ?? "Token" : "Token",
                        GrammaticalCase: el.TryGetProperty("grammaticalCase", out var gc) ? gc.GetString() ?? "None" : "None",
                        ExplanationVi: el.TryGetProperty("explanationVi", out var ex) ? ex.GetString() ?? "" : "",
                        LinkedGrammarId: el.TryGetProperty("linkedGrammarId", out var lg) ? lg.GetString() : null));
                }
            }

            var (spansOk, cleanSpans, errs) = ValidateSpans(originalSentence, rawSpans, validGrammarIds);
            if (!spansOk)
            {
                return (false, null, $"Span từ AI không hợp lệ: {string.Join("; ", errs)}");
            }

            var refs = cleanSpans.Select(s => s.LinkedGrammarId).Where(x => x is not null).Cast<string>().Distinct().ToList();
            return (true, new SentenceAnalysisDto(
                Sentence: originalSentence,
                WordOrderSummaryVi: summary,
                Spans: cleanSpans,
                GrammarRefs: refs,
                UncertaintyNoteVi: root.TryGetProperty("uncertaintyNoteVi", out var uEl) ? uEl.GetString() : null,
                IsAdvisoryOnly: true,
                FromCache: false,
                ModelUsed: modelUsed), null);
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException)
        {
            return (false, null, $"Lỗi phân tích JSON phân tích câu: {ex.Message}");
        }
    }
}
