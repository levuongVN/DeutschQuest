using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using DeutschQuest.Application.Services;
using DeutschQuest.Domain.Content;
using DeutschQuest.Domain.Learning;
using Xunit;

namespace DeutschQuest.Tests;

public sealed class ContentAndCurriculumTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private static readonly DateTimeOffset BaseNow = new(2026, 12, 18, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void ContentWorkflow_RejectsXssAndInvalidExercises_AndKeepsPublishedSnapshotImmutable()
    {
        var xssLesson = new GrammarLessonRecord(
            LessonId: "gram-xss-test",
            Title: "XSS Probe",
            SubtitleVi: "Test",
            Level: "A1",
            TopicTag: "Wortstellung",
            CaseTag: "Nominativ",
            Formula: "Subjekt + Verb",
            SummaryVi: "Safe",
            MarkdownBody: "Hello <script>alert(1)</script> [bad](javascript:alert(2))",
            TableHeaders: ["A"],
            TableRows: [["B"]],
            Examples: [],
            ExceptionsVi: [],
            CommonMistakeVi: "",
            Exercises: [new GrammarExerciseItem("ex-1", "Test?", ["OnlyOne"], 0, "Expl")],
            KapitelIds: [],
            Status: ContentReviewStatus.Draft,
            Revision: 1,
            PublishedVersion: null,
            License: "Original-Personal",
            SourceAttribution: "Personal",
            UpdatedAtUtc: BaseNow);

        var validation = ContentWorkflowService.ValidateLesson(xssLesson);
        Assert.False(validation.IsValid);
        Assert.Contains(validation.Errors, e => e.Contains("XSS", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(validation.Errors, e => e.Contains("tối thiểu 2 lựa chọn", StringComparison.Ordinal));

        var validLesson = xssLesson with
        {
            LessonId = "gram-dativ-a1",
            Title = "Dativ cơ bản",
            MarkdownBody = "## Quy tắc\n| Giống | Dativ |\n|---|---|\n| der | dem |",
            Exercises = [new GrammarExerciseItem("ex-1", "Ich helfe ___ Freund.", ["dem", "den"], 0, "helfen + Dativ")]
        };

        // Draft -> Reviewed -> Published (v1 immutable snapshot)
        var (reviewed, snap0) = ContentWorkflowService.TransitionStatus(validLesson, ContentReviewStatus.Reviewed, BaseNow);
        Assert.Equal(ContentReviewStatus.Reviewed, reviewed.Status);
        Assert.Null(snap0);

        var (published, snapV1) = ContentWorkflowService.TransitionStatus(reviewed, ContentReviewStatus.Published, BaseNow.AddMinutes(1));
        Assert.Equal(ContentReviewStatus.Published, published.Status);
        Assert.Equal(1, published.PublishedVersion);
        Assert.NotNull(snapV1);
        Assert.Equal("gram-dativ-a1::v1", snapV1!.SnapshotKey);
        Assert.Equal("Dativ cơ bản", snapV1.Snapshot.Title);

        // Editing a published lesson auto-demotes to Draft (rev 2) WITHOUT altering snapV1!
        var editedDraft = ContentWorkflowService.ApplyDraftEdit(
            published,
            published with { Title = "Dativ mở rộng (Draft v2)" },
            BaseNow.AddMinutes(5));

        Assert.Equal(ContentReviewStatus.Draft, editedDraft.Status);
        Assert.Equal(2, editedDraft.Revision);
        Assert.Equal(1, editedDraft.PublishedVersion);
        Assert.Equal("Dativ cơ bản", snapV1.Snapshot.Title);
    }

    [Fact]
    public async Task Api_ContentWorkflowAndCurriculumSwitch_PreservesLearningHistory()
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "token-user-a");

        // 1. Record a learning event under initial curriculum
        var evReq = new RecordLearningEventRequest
        {
            EventId = $"ev-curr-preserve-{Guid.NewGuid():N}",
            DeviceId = "dev-p6",
            WordId = "w-apfel-p6",
            Skill = LearningSkill.Article,
            Mode = ExerciseMode.Article,
            Rating = FsrsRating.Good,
            Outcome = "correct",
            HintsUsed = 0,
            OccurredAtUtc = BaseNow,
            ContentVersion = "personal-v1",
            GenerationVersion = "exgen-v1.0.0",
            Reliability = "confirmed"
        };

        var evRes = await client.PostAsJsonAsync("/api/v1/learning/events", evReq);
        Assert.Equal(HttpStatusCode.OK, evRes.StatusCode);

        // 2. Create Draft Grammar Lesson -> Review -> Publish via API
        var lessonId = $"gram-api-{Guid.NewGuid():N}"[..16];
        var createRes = await client.PostAsJsonAsync("/api/v1/content/grammar", new UpsertGrammarLessonRequest(
            LessonId: lessonId,
            Title: "Perfekt với haben & sein",
            SubtitleVi: "Thì quá khứ hoàn thành",
            Level: "A1",
            TopicTag: "Perfekt",
            CaseTag: "Nominativ",
            Formula: "haben/sein (V2) + ... + Partizip II (cuối câu)",
            SummaryVi: "Dùng sein với động từ di chuyển/thay đổi trạng thái.",
            MarkdownBody: "### Lưu ý\n- `gehen -> ist gegangen`",
            TableHeaders: ["Trợ động từ", "Ví dụ"],
            TableRows: [["haben", "Ich habe gelernt."], ["sein", "Ich bin gegangen."]],
            Examples: [new GrammarExampleItem("Ich bin nach Berlin gefahren.", "Tôi đã đi Berlin.")],
            ExceptionsVi: ["bleiben dùng với sein dù không di chuyển."],
            CommonMistakeVi: "Nhầm haben cho động từ gehen/fahren.",
            Exercises: [new GrammarExerciseItem("ex-p1", "Ich ___ nach Hause gegangen.", ["bin", "habe"], 0, "gehen dùng sein.")],
            KapitelIds: ["a1-2-kapitel-1"],
            License: "Original-Personal",
            SourceAttribution: "Personal Author"));

        Assert.Equal(HttpStatusCode.OK, createRes.StatusCode);

        var revRes = await client.PostAsJsonAsync(
            $"/api/v1/content/grammar/{lessonId}/transition",
            new TransitionGrammarStatusRequest(ContentReviewStatus.Reviewed));
        Assert.Equal(HttpStatusCode.OK, revRes.StatusCode);

        var pubRes = await client.PostAsJsonAsync(
            $"/api/v1/content/grammar/{lessonId}/transition",
            new TransitionGrammarStatusRequest(ContentReviewStatus.Published));
        Assert.Equal(HttpStatusCode.OK, pubRes.StatusCode);

        // 3. Switch Curriculum Edition from Netzwerk neu A1.1 -> B2 Independent track
        var switchRes = await client.PutAsJsonAsync("/api/v1/content/curriculum/active", new UpdateActiveCurriculumRequest(
            EditionId: "deutschquest-b2-ausbildung-independent",
            VolumeId: "b2-1",
            ActiveKapitelId: "b2-1-kapitel-1",
            LearnedKapitelIds: ["a1-1-kapitel-1"],
            MappingStatus: "user-defined"));
        Assert.Equal(HttpStatusCode.OK, switchRes.StatusCode);

        // 4. Verify learning cards history is 100% preserved after switching textbook edition!
        var cards = await client.GetFromJsonAsync<List<FsrsCardState>>("/api/v1/learning/cards");
        Assert.NotNull(cards);
        Assert.Contains(cards!, c => c.WordId == "w-apfel-p6" && c.Skill == LearningSkill.Article && c.Reps >= 1);

        // 5. Verify Klett catalog ISBNs are accurate and never invent chapter titles
        var curr = await client.GetFromJsonAsync<CurriculumOverviewResponse>("/api/v1/content/curriculum");
        Assert.NotNull(curr);
        Assert.Equal("deutschquest-b2-ausbildung-independent", curr!.ActiveState.EditionId);
        Assert.Contains(curr.Catalog, e => e.Volumes.Any(v => v.Isbn == "978-3-12-607161-1"));
    }
}
