using System.Text.Json.Serialization;

namespace DeutschQuest.DataProcessor.Domain;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ContentOrigin
{
    Original,
    LicensedSource,
    ImportedUnverified,
    AiDraft,
    Fixture
}

public sealed record ContentLexicalItem
{
    public required string Id { get; init; }
    public required string LemmaNfc { get; init; }
    public required string Pos { get; init; }
    public required string CefrLevel { get; init; }
    public required string Topic { get; init; }
    public string? Article { get; init; }
    public string? Plural { get; init; }
    public required List<string> VietnameseMeanings { get; init; }
    public required ContentOrigin Origin { get; init; }
    public required string License { get; init; }
    public required string Attribution { get; init; }
    public required int Revision { get; init; }
    public required string ContentHash { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? ReviewProvenance { get; init; }
}

public sealed record ContentGrammarLesson
{
    public required string Id { get; init; }
    public required string Title { get; init; }
    public required string CefrLevel { get; init; }
    public required string Topic { get; init; }
    public required string Formula { get; init; }
    public required List<string> Examples { get; init; }
    public required ContentOrigin Origin { get; init; }
    public required string License { get; init; }
    public required int Revision { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? ReviewProvenance { get; init; }
}

public sealed record ContentTranslationPrompt
{
    public required string Id { get; init; }
    public required string Direction { get; init; } // "DE-VI" or "VI-DE"
    public required string SourceText { get; init; }
    public required List<string> AcceptedAnswers { get; init; }
    public required string RationaleVi { get; init; }
    public required string CefrLevel { get; init; }
    public required string Topic { get; init; }
    public List<string> LinkedLexemeIds { get; init; } = [];
    public List<string> LinkedGrammarIds { get; init; } = [];
    public string? ReversePairId { get; init; }
    public required ContentOrigin Origin { get; init; }
    public required string License { get; init; }
    public required int Revision { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? ReviewProvenance { get; init; }
}

public sealed record ContentGrammarExercise
{
    public required string Id { get; init; }
    public required string GrammarLessonId { get; init; }
    public required string Prompt { get; init; }
    public required List<string> AcceptedAnswers { get; init; }
    public required string RationaleVi { get; init; }
    public required string CefrLevel { get; init; }
    public required string Difficulty { get; init; }
    public required ContentOrigin Origin { get; init; }
    public required string License { get; init; }
    public required int Revision { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? ReviewProvenance { get; init; }
}

public sealed record ContentBankDocument
{
    public required string SchemaVersion { get; init; }
    public required string BankVersion { get; init; }
    public List<ContentLexicalItem> Lexemes { get; init; } = [];
    public List<ContentGrammarLesson> GrammarLessons { get; init; } = [];
    public List<ContentTranslationPrompt> Translations { get; init; } = [];
    public List<ContentGrammarExercise> GrammarExercises { get; init; } = [];
}

public static class ReviewStateMachine
{
    public static bool CanTransition(ReviewStatus from, ReviewStatus to) => (from, to) switch
    {
        (ReviewStatus.Imported, ReviewStatus.Draft) => true,
        (ReviewStatus.Imported, ReviewStatus.Rejected) => true,
        (ReviewStatus.Draft, ReviewStatus.InReview) => true,
        (ReviewStatus.Draft, ReviewStatus.Rejected) => true,
        (ReviewStatus.InReview, ReviewStatus.Reviewed) => true,
        (ReviewStatus.InReview, ReviewStatus.Draft) => true,
        (ReviewStatus.InReview, ReviewStatus.Rejected) => true,
        (ReviewStatus.Reviewed, ReviewStatus.Published) => true,
        (ReviewStatus.Reviewed, ReviewStatus.Draft) => true,
        (ReviewStatus.Published, ReviewStatus.Draft) => false, // Published version is immutable; edit creates new revision
        _ => false
    };

    /// <summary>
    /// Editing a reviewed/in-review item invalidates prior approval and bumps revision.
    /// Editing a published item throws because published versions are immutable.
    /// </summary>
    public static ContentLexicalItem ApplyContentEdit(
        ContentLexicalItem item,
        List<string> newVietnameseMeanings,
        string? newArticle = null)
    {
        if (item.ReviewStatus == ReviewStatus.Published)
        {
            throw new InvalidOperationException(
                $"Bản ghi đã xuất bản '{item.Id}' (rev {item.Revision}) là bất biến; cần tạo bản nháp revision mới thay vì sửa trực tiếp.");
        }

        var nextRev = item.Revision + 1;
        var hashInput = $"{item.LemmaNfc}|{item.Pos}|{newArticle ?? item.Article}|{string.Join(";", newVietnameseMeanings)}";
        return item with
        {
            VietnameseMeanings = newVietnameseMeanings,
            Article = newArticle ?? item.Article,
            Revision = nextRev,
            ContentHash = TextNormalization.ComputeShortSha256(hashInput, 16),
            ReviewStatus = ReviewStatus.Draft,
            ReviewProvenance = null // Invalidate approval on edit
        };
    }

    public static ContentLexicalItem Approve(ContentLexicalItem item, ReviewProvenance provenance)
    {
        if (item.ReviewStatus != ReviewStatus.InReview)
        {
            throw new InvalidOperationException($"Chỉ có thể duyệt mục ở trạng thái InReview (hiện tại: {item.ReviewStatus}).");
        }
        if (string.IsNullOrWhiteSpace(provenance.Reviewer) ||
            string.IsNullOrWhiteSpace(provenance.Role) ||
            string.IsNullOrWhiteSpace(provenance.Method))
        {
            throw new ArgumentException("ReviewProvenance bắt buộc có reviewer, role và method.");
        }
        if (provenance.Method.Contains("ai-only", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Không chấp nhận phê duyệt nội dung chỉ dựa trên AI (ai-only).");
        }
        if (provenance.Revision != item.Revision)
        {
            throw new InvalidOperationException($"Revision duyệt ({provenance.Revision}) không khớp revision hiện tại ({item.Revision}).");
        }

        return item with
        {
            ReviewStatus = ReviewStatus.Reviewed,
            ReviewProvenance = provenance
        };
    }
}
