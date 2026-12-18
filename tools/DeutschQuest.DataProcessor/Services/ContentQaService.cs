using System.Text;
using System.Text.Json;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Services;

public sealed record ContentQaIssue
{
    public required string Severity { get; init; } // "ERROR" | "WARN"
    public required string Code { get; init; }
    public required string ItemId { get; init; }
    public required string Message { get; init; }
}

public sealed record ContentCoverageReport
{
    public required bool ContentReadyGatePassed { get; init; }
    public required int ReviewedA1Lexemes { get; init; }
    public required int TargetA1Lexemes { get; init; }
    public required int ReviewedA1Verbs { get; init; }
    public required int TargetA1Verbs { get; init; }
    public required int ReviewedTopics { get; init; }
    public required int TargetTopics { get; init; }
    public required int ReviewedGrammarLessons { get; init; }
    public required int TargetGrammarLessons { get; init; }
    public required int ReviewedTranslations { get; init; }
    public required int TargetTranslations { get; init; }
    public required int ReviewedTranslationsDeVi { get; init; }
    public required int ReviewedTranslationsViDe { get; init; }
    public required int ReviewedGrammarExercises { get; init; }
    public required int TargetGrammarExercises { get; init; }
    public required Dictionary<string, int> LexemesByStatus { get; init; }
    public required int ExcludedFixturesOrAiOrImported { get; init; }
}

public sealed record ContentQaReport
{
    public required string BankVersion { get; init; }
    public required bool ValidationPassed { get; init; }
    public required ContentCoverageReport Coverage { get; init; }
    public required List<ContentQaIssue> Issues { get; init; }
}

public sealed class ContentQaService
{
    public const int MvpTargetA1Lexemes = 300;
    public const int MvpTargetA1Verbs = 50;
    public const int MvpTargetTopics = 15;
    public const int MvpTargetGrammarLessons = 15;
    public const int MvpTargetTranslations = 300;
    public const int MvpTargetGrammarExercises = 150;

    private static readonly HashSet<string> DisallowedLicenseKeywords = new(StringComparer.OrdinalIgnoreCase)
    {
        "unknown",
        "blocked",
        "copyright-goethe",
        "netzwerk-copy",
        "unverified"
    };

    public ContentBankDocument LoadBank(string path)
    {
        var json = File.ReadAllText(path);
        return JsonSerializer.Deserialize<ContentBankDocument>(json, CanonicalJson.ReadOptions)
            ?? throw new InvalidDataException($"Không thể đọc content bank từ '{path}'.");
    }

    public List<ContentQaIssue> FindDuplicates(ContentBankDocument bank)
    {
        var issues = new List<ContentQaIssue>();

        // 1. Duplicate IDs
        CheckDuplicateIds(bank.Lexemes.Select(x => x.Id), "LEXEME", issues);
        CheckDuplicateIds(bank.GrammarLessons.Select(x => x.Id), "GRAMMAR_LESSON", issues);
        CheckDuplicateIds(bank.Translations.Select(x => x.Id), "TRANSLATION", issues);
        CheckDuplicateIds(bank.GrammarExercises.Select(x => x.Id), "GRAMMAR_EXERCISE", issues);

        // 2. Duplicate canonical (lemmaNfc, pos) within lexemes
        var seenLemmaPos = new Dictionary<(string, string), string>();
        foreach (var lex in bank.Lexemes)
        {
            var key = (TextNormalization.ToNfc(lex.LemmaNfc), TextNormalization.ToNfc(lex.Pos).ToLowerInvariant());
            if (seenLemmaPos.TryGetValue(key, out var existingId))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "DUPLICATE_CANONICAL_LEMMA",
                    ItemId = lex.Id,
                    Message = $"Trùng mục từ chuẩn ({key.Item1}, {key.Item2}) với '{existingId}'."
                });
            }
            else
            {
                seenLemmaPos[key] = lex.Id;
            }
        }

        // 3. Duplicate translation prompts (direction + normalized source text)
        var seenTrans = new Dictionary<(string, string), string>();
        foreach (var tr in bank.Translations)
        {
            var key = (tr.Direction.ToUpperInvariant(), TextNormalization.ToCasefold(tr.SourceText));
            if (seenTrans.TryGetValue(key, out var existingId))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "DUPLICATE_TRANSLATION_PROMPT",
                    ItemId = tr.Id,
                    Message = $"Trùng câu dịch ({key.Item1}) với '{existingId}'."
                });
            }
            else
            {
                seenTrans[key] = tr.Id;
            }
        }

        return issues;
    }

    public List<ContentQaIssue> Validate(ContentBankDocument bank)
    {
        var issues = new List<ContentQaIssue>();
        issues.AddRange(FindDuplicates(bank));

        var lexemeIds = bank.Lexemes.Select(x => x.Id).ToHashSet(StringComparer.Ordinal);
        var grammarIds = bank.GrammarLessons.Select(x => x.Id).ToHashSet(StringComparer.Ordinal);

        foreach (var lex in bank.Lexemes)
        {
            ValidateLicenseAndReview(lex.Id, lex.License, lex.Origin, lex.ReviewStatus, lex.ReviewProvenance, lex.Revision, issues);
            if (lex.VietnameseMeanings.Count == 0 || lex.VietnameseMeanings.All(string.IsNullOrWhiteSpace))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "MISSING_MEANING",
                    ItemId = lex.Id,
                    Message = $"Mục từ '{lex.LemmaNfc}' thiếu nghĩa tiếng Việt."
                });
            }
        }

        foreach (var gl in bank.GrammarLessons)
        {
            ValidateLicenseAndReview(gl.Id, gl.License, gl.Origin, gl.ReviewStatus, gl.ReviewProvenance, gl.Revision, issues);
            if (string.IsNullOrWhiteSpace(gl.Formula) || gl.Examples.Count == 0)
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "INCOMPLETE_GRAMMAR_LESSON",
                    ItemId = gl.Id,
                    Message = $"Bài ngữ pháp '{gl.Title}' thiếu công thức hoặc ví dụ."
                });
            }
        }

        foreach (var tr in bank.Translations)
        {
            ValidateLicenseAndReview(tr.Id, tr.License, tr.Origin, tr.ReviewStatus, tr.ReviewProvenance, tr.Revision, issues);
            if (tr.AcceptedAnswers.Count == 0 || tr.AcceptedAnswers.All(string.IsNullOrWhiteSpace))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "MISSING_ANSWER_KEY",
                    ItemId = tr.Id,
                    Message = "Câu dịch thiếu danh sách đáp án chấp nhận (acceptedAnswers)."
                });
            }
            if (string.IsNullOrWhiteSpace(tr.RationaleVi))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "MISSING_RATIONALE",
                    ItemId = tr.Id,
                    Message = "Câu dịch thiếu giải thích tiếng Việt."
                });
            }
            foreach (var lid in tr.LinkedLexemeIds)
            {
                if (!lexemeIds.Contains(lid))
                {
                    issues.Add(new ContentQaIssue
                    {
                        Severity = "ERROR",
                        Code = "BROKEN_LEXEME_LINK",
                        ItemId = tr.Id,
                        Message = $"Liên kết lexeme hỏng: '{lid}' không tồn tại trong bank."
                    });
                }
            }
            foreach (var gid in tr.LinkedGrammarIds)
            {
                if (!grammarIds.Contains(gid))
                {
                    issues.Add(new ContentQaIssue
                    {
                        Severity = "ERROR",
                        Code = "BROKEN_GRAMMAR_LINK",
                        ItemId = tr.Id,
                        Message = $"Liên kết grammar hỏng: '{gid}' không tồn tại trong bank."
                    });
                }
            }
        }

        foreach (var ex in bank.GrammarExercises)
        {
            ValidateLicenseAndReview(ex.Id, ex.License, ex.Origin, ex.ReviewStatus, ex.ReviewProvenance, ex.Revision, issues);
            if (ex.AcceptedAnswers.Count == 0 || ex.AcceptedAnswers.All(string.IsNullOrWhiteSpace))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "MISSING_ANSWER_KEY",
                    ItemId = ex.Id,
                    Message = "Bài tập ngữ pháp thiếu đáp án."
                });
            }
            if (!grammarIds.Contains(ex.GrammarLessonId))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "BROKEN_GRAMMAR_LINK",
                    ItemId = ex.Id,
                    Message = $"Bài tập ngữ pháp trỏ tới bài học không tồn tại: '{ex.GrammarLessonId}'."
                });
            }
        }

        return issues;
    }

    public ContentCoverageReport ComputeCoverage(ContentBankDocument bank)
    {
        bool IsCountableReviewed(ContentOrigin origin, ReviewStatus status, ReviewProvenance? prov) =>
            origin is ContentOrigin.Original or ContentOrigin.LicensedSource &&
            status is ReviewStatus.Reviewed or ReviewStatus.Published &&
            prov is not null &&
            !string.IsNullOrWhiteSpace(prov.Reviewer);

        var countableLexemes = bank.Lexemes
            .Where(l => string.Equals(l.CefrLevel, "A1", StringComparison.OrdinalIgnoreCase) &&
                        IsCountableReviewed(l.Origin, l.ReviewStatus, l.ReviewProvenance))
            .ToList();

        var reviewedA1Verbs = countableLexemes
            .Count(l => string.Equals(l.Pos, "verb", StringComparison.OrdinalIgnoreCase));

        var reviewedTopics = countableLexemes
            .Select(l => l.Topic)
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count();

        var reviewedGrammarLessons = bank.GrammarLessons
            .Count(g => IsCountableReviewed(g.Origin, g.ReviewStatus, g.ReviewProvenance));

        var reviewedTranslations = bank.Translations
            .Where(t => IsCountableReviewed(t.Origin, t.ReviewStatus, t.ReviewProvenance))
            .ToList();

        var reviewedDeVi = reviewedTranslations.Count(t => string.Equals(t.Direction, "DE-VI", StringComparison.OrdinalIgnoreCase));
        var reviewedViDe = reviewedTranslations.Count(t => string.Equals(t.Direction, "VI-DE", StringComparison.OrdinalIgnoreCase));

        var reviewedExercises = bank.GrammarExercises
            .Count(e => IsCountableReviewed(e.Origin, e.ReviewStatus, e.ReviewProvenance));

        var byStatus = bank.Lexemes
            .GroupBy(l => l.ReviewStatus.ToString(), StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.Count(), StringComparer.Ordinal);

        var excluded = bank.Lexemes.Count(l => l.Origin is ContentOrigin.Fixture or ContentOrigin.AiDraft or ContentOrigin.ImportedUnverified)
            + bank.Translations.Count(t => t.Origin is ContentOrigin.Fixture or ContentOrigin.AiDraft or ContentOrigin.ImportedUnverified)
            + bank.GrammarExercises.Count(e => e.Origin is ContentOrigin.Fixture or ContentOrigin.AiDraft or ContentOrigin.ImportedUnverified);

        var gatePassed =
            countableLexemes.Count >= MvpTargetA1Lexemes &&
            reviewedA1Verbs >= MvpTargetA1Verbs &&
            reviewedTopics >= MvpTargetTopics &&
            reviewedGrammarLessons >= MvpTargetGrammarLessons &&
            reviewedTranslations.Count >= MvpTargetTranslations &&
            reviewedExercises >= MvpTargetGrammarExercises;

        return new ContentCoverageReport
        {
            ContentReadyGatePassed = gatePassed,
            ReviewedA1Lexemes = countableLexemes.Count,
            TargetA1Lexemes = MvpTargetA1Lexemes,
            ReviewedA1Verbs = reviewedA1Verbs,
            TargetA1Verbs = MvpTargetA1Verbs,
            ReviewedTopics = reviewedTopics,
            TargetTopics = MvpTargetTopics,
            ReviewedGrammarLessons = reviewedGrammarLessons,
            TargetGrammarLessons = MvpTargetGrammarLessons,
            ReviewedTranslations = reviewedTranslations.Count,
            TargetTranslations = MvpTargetTranslations,
            ReviewedTranslationsDeVi = reviewedDeVi,
            ReviewedTranslationsViDe = reviewedViDe,
            ReviewedGrammarExercises = reviewedExercises,
            TargetGrammarExercises = MvpTargetGrammarExercises,
            LexemesByStatus = byStatus,
            ExcludedFixturesOrAiOrImported = excluded
        };
    }

    public ContentQaReport RunAudit(ContentBankDocument bank)
    {
        var issues = Validate(bank);
        var coverage = ComputeCoverage(bank);
        return new ContentQaReport
        {
            BankVersion = bank.BankVersion,
            ValidationPassed = issues.All(i => i.Severity != "ERROR"),
            Coverage = coverage,
            Issues = issues
        };
    }

    public static string RenderMarkdown(ContentQaReport report)
    {
        var c = report.Coverage;
        var sb = new StringBuilder();
        sb.AppendLine($"# Báo cáo kiểm toán nội dung · {report.BankVersion}");
        sb.AppendLine();
        sb.AppendLine($"- Validation schema/link/license: **{(report.ValidationPassed ? "PASS" : "FAIL")}** ({report.Issues.Count} vấn đề)");
        sb.AppendLine($"- Content-ready Gate (Phase 8.5): **{(c.ContentReadyGatePassed ? "PASS" : "BLOCKED")}**");
        sb.AppendLine($"- Bản ghi bị loại khỏi chỉ tiêu (fixture/AI draft/imported): {c.ExcludedFixturesOrAiOrImported}");
        sb.AppendLine();
        sb.AppendLine("| Hạng mục MVP | Đã duyệt | Chỉ tiêu | Còn thiếu |");
        sb.AppendLine("|---|---:|---:|---:|");
        sb.AppendLine($"| Từ A1 | {c.ReviewedA1Lexemes} | {c.TargetA1Lexemes} | {Math.Max(0, c.TargetA1Lexemes - c.ReviewedA1Lexemes)} |");
        sb.AppendLine($"| Trong đó động từ | {c.ReviewedA1Verbs} | {c.TargetA1Verbs} | {Math.Max(0, c.TargetA1Verbs - c.ReviewedA1Verbs)} |");
        sb.AppendLine($"| Chủ đề | {c.ReviewedTopics} | {c.TargetTopics} | {Math.Max(0, c.TargetTopics - c.ReviewedTopics)} |");
        sb.AppendLine($"| Bài ngữ pháp | {c.ReviewedGrammarLessons} | {c.TargetGrammarLessons} | {Math.Max(0, c.TargetGrammarLessons - c.ReviewedGrammarLessons)} |");
        sb.AppendLine($"| Câu dịch (DE-VI={c.ReviewedTranslationsDeVi}, VI-DE={c.ReviewedTranslationsViDe}) | {c.ReviewedTranslations} | {c.TargetTranslations} | {Math.Max(0, c.TargetTranslations - c.ReviewedTranslations)} |");
        sb.AppendLine($"| Bài tập ngữ pháp | {c.ReviewedGrammarExercises} | {c.TargetGrammarExercises} | {Math.Max(0, c.TargetGrammarExercises - c.ReviewedGrammarExercises)} |");

        if (report.Issues.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("## Chi tiết lỗi / cảnh báo");
            foreach (var issue in report.Issues)
            {
                sb.AppendLine($"- `[{issue.Severity}]` `{issue.Code}` ({issue.ItemId}): {issue.Message}");
            }
        }

        return sb.ToString();
    }

    private static void CheckDuplicateIds(IEnumerable<string> ids, string kind, List<ContentQaIssue> issues)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var id in ids)
        {
            if (!seen.Add(id))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = $"DUPLICATE_{kind}_ID",
                    ItemId = id,
                    Message = $"Trùng mã định danh {kind}: '{id}'."
                });
            }
        }
    }

    private static void ValidateLicenseAndReview(
        string id,
        string license,
        ContentOrigin origin,
        ReviewStatus status,
        ReviewProvenance? prov,
        int revision,
        List<ContentQaIssue> issues)
    {
        if (string.IsNullOrWhiteSpace(license) ||
            DisallowedLicenseKeywords.Any(k => license.Contains(k, StringComparison.OrdinalIgnoreCase)))
        {
            issues.Add(new ContentQaIssue
            {
                Severity = "ERROR",
                Code = "LICENSE_GATE_VIOLATION",
                ItemId = id,
                Message = $"Giấy phép không hợp lệ hoặc bị chặn: '{license}'."
            });
        }

        if (status is ReviewStatus.Reviewed or ReviewStatus.Published)
        {
            if (origin is ContentOrigin.AiDraft or ContentOrigin.ImportedUnverified or ContentOrigin.Fixture)
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "UNVERIFIED_ORIGIN_MARKED_REVIEWED",
                    ItemId = id,
                    Message = $"Nguồn '{origin}' không được phép mang trạng thái {status} trực tiếp."
                });
            }

            if (prov is null || string.IsNullOrWhiteSpace(prov.Reviewer) || string.IsNullOrWhiteSpace(prov.Role))
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "MISSING_REVIEWER_PROVENANCE",
                    ItemId = id,
                    Message = $"Bản ghi ở trạng thái {status} bắt buộc phải có thông tin người duyệt (reviewer/role/method/date/revision)."
                });
            }
            else if (prov.Revision != revision)
            {
                issues.Add(new ContentQaIssue
                {
                    Severity = "ERROR",
                    Code = "STALE_REVIEW_REVISION",
                    ItemId = id,
                    Message = $"Revision duyệt ({prov.Revision}) khác revision nội dung ({revision}) — cần duyệt lại."
                });
            }
        }
    }
}
