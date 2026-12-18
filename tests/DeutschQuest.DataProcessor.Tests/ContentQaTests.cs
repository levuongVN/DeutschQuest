using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Services;
using Xunit;

namespace DeutschQuest.DataProcessor.Tests;

public sealed class ContentQaTests
{
    [Fact]
    public void ReviewStateMachine_EnforcesTransitionsInvalidatesOnEditAndProtectsPublished()
    {
        Assert.True(ReviewStateMachine.CanTransition(ReviewStatus.Draft, ReviewStatus.InReview));
        Assert.True(ReviewStateMachine.CanTransition(ReviewStatus.InReview, ReviewStatus.Reviewed));
        Assert.True(ReviewStateMachine.CanTransition(ReviewStatus.Reviewed, ReviewStatus.Published));
        Assert.False(ReviewStateMachine.CanTransition(ReviewStatus.Published, ReviewStatus.Draft));
        Assert.False(ReviewStateMachine.CanTransition(ReviewStatus.Imported, ReviewStatus.Published));

        var item = new ContentLexicalItem
        {
            Id = "core_a1_name",
            LemmaNfc = "Name",
            Pos = "noun",
            CefrLevel = "A1",
            Topic = "Tự giới thiệu",
            Article = "der",
            VietnameseMeanings = ["tên"],
            Origin = ContentOrigin.Original,
            License = "CC BY-SA 4.0",
            Attribution = "Owner",
            Revision = 1,
            ContentHash = "h1",
            ReviewStatus = ReviewStatus.InReview
        };

        // AI-only approval must be rejected
        Assert.Throws<InvalidOperationException>(() => ReviewStateMachine.Approve(item, new ReviewProvenance
        {
            Reviewer = "gemini",
            Role = "model",
            Method = "ai-only",
            ReviewedAt = "2026-12-18",
            Revision = 1,
            Decision = "approved"
        }));

        // Human reviewer approval succeeds
        var reviewed = ReviewStateMachine.Approve(item, new ReviewProvenance
        {
            Reviewer = "owner",
            Role = "project-owner",
            Method = "human-bilingual-review",
            ReviewedAt = "2026-12-18",
            Revision = 1,
            Decision = "approved"
        });
        Assert.Equal(ReviewStatus.Reviewed, reviewed.ReviewStatus);
        Assert.NotNull(reviewed.ReviewProvenance);

        // Editing invalidates approval and increments revision
        var edited = ReviewStateMachine.ApplyContentEdit(reviewed, ["tên", "họ tên"]);
        Assert.Equal(ReviewStatus.Draft, edited.ReviewStatus);
        Assert.Null(edited.ReviewProvenance);
        Assert.Equal(2, edited.Revision);

        // Published version is immutable
        var published = reviewed with { ReviewStatus = ReviewStatus.Published };
        Assert.Throws<InvalidOperationException>(() => ReviewStateMachine.ApplyContentEdit(published, ["sửa trực tiếp"]));
    }

    [Fact]
    public void ContentQaService_DetectsDuplicatesMissingAnswersBrokenLinksAndLicenseViolations()
    {
        var bank = new ContentBankDocument
        {
            SchemaVersion = "1.0.0",
            BankVersion = "test-defect-bank",
            Lexemes =
            [
                new ContentLexicalItem
                {
                    Id = "lex_1",
                    LemmaNfc = "Hallo",
                    Pos = "interjection",
                    CefrLevel = "A1",
                    Topic = "Tự giới thiệu",
                    VietnameseMeanings = ["xin chào"],
                    Origin = ContentOrigin.AiDraft, // AI draft marked Reviewed -> ERROR
                    License = "CC BY-SA 4.0",
                    Attribution = "AI",
                    Revision = 1,
                    ContentHash = "h1",
                    ReviewStatus = ReviewStatus.Reviewed,
                    ReviewProvenance = new ReviewProvenance
                    {
                        Reviewer = "owner",
                        Role = "owner",
                        Method = "human",
                        ReviewedAt = "2026-12-18",
                        Revision = 1,
                        Decision = "approved"
                    }
                },
                new ContentLexicalItem
                {
                    Id = "lex_2",
                    LemmaNfc = "Hallo", // Duplicate canonical lemma+pos -> ERROR
                    Pos = "interjection",
                    CefrLevel = "A1",
                    Topic = "Tự giới thiệu",
                    VietnameseMeanings = ["chào"],
                    Origin = ContentOrigin.Original,
                    License = "blocked-unknown", // License violation -> ERROR
                    Attribution = "Unknown",
                    Revision = 1,
                    ContentHash = "h2",
                    ReviewStatus = ReviewStatus.Draft
                }
            ],
            Translations =
            [
                new ContentTranslationPrompt
                {
                    Id = "tr_1",
                    Direction = "DE-VI",
                    SourceText = "Hallo!",
                    AcceptedAnswers = [], // Missing answer key -> ERROR
                    RationaleVi = "",     // Missing rationale -> ERROR
                    CefrLevel = "A1",
                    Topic = "Tự giới thiệu",
                    LinkedLexemeIds = ["lex_missing"],     // Broken lexeme link -> ERROR
                    LinkedGrammarIds = ["gram_missing"],   // Broken grammar link -> ERROR
                    Origin = ContentOrigin.Fixture,
                    License = "CC BY-SA 4.0",
                    Revision = 1,
                    ReviewStatus = ReviewStatus.Draft
                }
            ]
        };

        var qa = new ContentQaService();
        var report = qa.RunAudit(bank);

        Assert.False(report.ValidationPassed);
        Assert.False(report.Coverage.ContentReadyGatePassed);
        Assert.Equal(0, report.Coverage.ReviewedA1Lexemes); // AI draft excluded!
        Assert.Equal(2, report.Coverage.ExcludedFixturesOrAiOrImported);

        var codes = report.Issues.Select(i => i.Code).ToHashSet(StringComparer.Ordinal);
        Assert.Contains("DUPLICATE_CANONICAL_LEMMA", codes);
        Assert.Contains("UNVERIFIED_ORIGIN_MARKED_REVIEWED", codes);
        Assert.Contains("LICENSE_GATE_VIOLATION", codes);
        Assert.Contains("MISSING_ANSWER_KEY", codes);
        Assert.Contains("BROKEN_LEXEME_LINK", codes);
        Assert.Contains("BROKEN_GRAMMAR_LINK", codes);
    }

    [Fact]
    public void AlphaDraftBank_ValidatesCleanlyAndReportsHonestZeroReviewed()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "DeutschQuest.slnx")))
        {
            dir = dir.Parent;
        }
        Assert.NotNull(dir);

        var draftPath = Path.Combine(dir!.FullName, "content/drafts/alpha-tu-gioi-thieu.json");
        var qa = new ContentQaService();
        var bank = qa.LoadBank(draftPath);
        var report = qa.RunAudit(bank);

        Assert.True(report.ValidationPassed, string.Join("; ", report.Issues.Select(i => i.Message)));
        Assert.False(report.Coverage.ContentReadyGatePassed);
        Assert.Equal(0, report.Coverage.ReviewedA1Lexemes);
        Assert.Equal(10, report.Coverage.LexemesByStatus["Draft"]);
    }
}
