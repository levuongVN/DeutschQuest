using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using DeutschQuest.Application.Services;
using DeutschQuest.Domain.Learning;
using Xunit;

namespace DeutschQuest.Tests;

public sealed class LearningAndFsrsTests
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    [Fact]
    public void FsrsScheduler_GoldenVectors_ProgressesStabilityAndHandlesLapse()
    {
        var day0 = new DateTimeOffset(2026, 12, 18, 9, 0, 0, TimeSpan.Zero);
        var card = FsrsCardState.CreateNew("w-apfel", LearningSkill.Meaning, day0);

        // First Good review: stability = w[2] = 3.173, scheduledDays = 3
        var r1 = FsrsScheduler.Schedule(card, FsrsRating.Good, day0);
        Assert.Equal(FsrsState.Review, r1.State);
        Assert.Equal(3.173, r1.Stability);
        Assert.Equal(3, r1.ScheduledDays);
        Assert.Equal(day0.AddDays(3), r1.DueAtUtc);
        Assert.Equal(1, r1.Reps);
        Assert.Equal(0, r1.Lapses);

        // Second Good review 3 days later: stability grows significantly, interval > 3 days
        var r2 = FsrsScheduler.Schedule(r1, FsrsRating.Good, day0.AddDays(3));
        Assert.True(r2.Stability > r1.Stability);
        Assert.True(r2.ScheduledDays > r1.ScheduledDays);
        Assert.Equal(2, r2.Reps);

        // Lapse (Again) -> Relearning, lapses incremented, due in 10 minutes
        var r3 = FsrsScheduler.Schedule(r2, FsrsRating.Again, day0.AddDays(3 + r2.ScheduledDays));
        Assert.Equal(FsrsState.Relearning, r3.State);
        Assert.Equal(1, r3.Lapses);
        Assert.Equal(0, r3.ScheduledDays);
        Assert.Equal(day0.AddDays(3 + r2.ScheduledDays).AddMinutes(10), r3.DueAtUtc);
    }

    [Fact]
    public void FsrsScheduler_CanonicalReplay_IsOrderIndependent_DeduplicatesEventId_AndTimezoneSafe()
    {
        // Same UTC instant represented in UTC+7 and UTC-5 (including DST boundary)
        var t1Utc = new DateTimeOffset(2026, 3, 28, 22, 0, 0, TimeSpan.Zero);
        var t1Local = t1Utc.ToOffset(TimeSpan.FromHours(7));
        var t2Utc = new DateTimeOffset(2026, 3, 31, 22, 0, 0, TimeSpan.Zero); // crosses EU DST switch

        var ev1 = new LearningEvent
        {
            EventId = "ev-1", DeviceId = "dev-a", WordId = "w-apfel", Skill = LearningSkill.Article,
            Mode = ExerciseMode.Article, Rating = FsrsRating.Good, Outcome = "correct", OccurredAtUtc = t1Local
        };
        var ev2 = new LearningEvent
        {
            EventId = "ev-2", DeviceId = "dev-b", WordId = "w-apfel", Skill = LearningSkill.Article,
            Mode = ExerciseMode.Article, Rating = FsrsRating.Easy, Outcome = "correct", OccurredAtUtc = t2Utc
        };

        // Replay in forward order vs reverse order + duplicate ev1 -> MUST be byte-identical!
        var forward = FsrsScheduler.ReplayCanonical("w-apfel", LearningSkill.Article, [ev1, ev2], t2Utc);
        var reversedWithDup = FsrsScheduler.ReplayCanonical("w-apfel", LearningSkill.Article, [ev2, ev1, ev1], t2Utc);

        Assert.Equal(forward.Stability, reversedWithDup.Stability);
        Assert.Equal(forward.Difficulty, reversedWithDup.Difficulty);
        Assert.Equal(forward.DueAtUtc, reversedWithDup.DueAtUtc);
        Assert.Equal(2, reversedWithDup.Reps);
        Assert.Equal(TimeSpan.Zero, reversedWithDup.DueAtUtc.Offset);
    }

    [Fact]
    public void ExerciseGenerator_ApfelAndVerbs_RespectsMissingFields_ExcludesSynonyms_RejectsUnreviewed_AndIsSeedDeterministic()
    {
        var pool = new List<StudyVocabItem>
        {
            new()
            {
                WordId = "w-apfel", DeckId = "d1", Lemma = "Apfel", Article = "der", Plural = "Äpfel",
                Pos = "noun", Level = "A1", MeaningVi = "quả táo", Synonyms = ["trái táo"],
                ExampleDe = "Ich esse einen Apfel.", ExampleVi = "Tôi ăn một quả táo.", ReviewProvenance = "Reviewed"
            },
            new()
            {
                WordId = "w-tisch", DeckId = "d1", Lemma = "Tisch", Article = "der", Plural = null, // missing plural!
                Pos = "noun", Level = "A1", MeaningVi = "cái bàn", ReviewProvenance = "Personal"
            },
            new()
            {
                WordId = "w-buch", DeckId = "d1", Lemma = "Buch", Article = "das", Plural = "Bücher",
                Pos = "noun", Level = "A1", MeaningVi = "quyển sách", ReviewProvenance = "Reviewed"
            },
            new()
            {
                WordId = "w-schule", DeckId = "d1", Lemma = "Schule", Article = "die", Plural = "Schulen",
                Pos = "noun", Level = "A1", MeaningVi = "trường học", ReviewProvenance = "Reviewed"
            },
            new()
            {
                WordId = "w-syn-trap", DeckId = "d1", Lemma = "Obst", Article = "das",
                Pos = "noun", Level = "A1", MeaningVi = "trái táo", ReviewProvenance = "Reviewed" // synonym trap!
            },
            new()
            {
                WordId = "w-gehen", DeckId = "d1", Lemma = "gehen", Pos = "verb", Level = "A1",
                MeaningVi = "đi", Auxiliary = "sein", PartizipII = "gegangen",
                ConjugationPraesens = new Dictionary<string, string> { ["du"] = "gehst", ["er/sie/es"] = "geht" },
                ReviewProvenance = "Reviewed"
            },
            new()
            {
                WordId = "w-verb-no-aux", DeckId = "d1", Lemma = "lernen", Pos = "verb", Level = "A1",
                MeaningVi = "học", Auxiliary = null, PartizipII = null, ReviewProvenance = "Personal"
            },
            new()
            {
                WordId = "w-unreviewed-imported", DeckId = "d1", Lemma = "Ungeprüft", Article = "das", Plural = "Ungeprüfte",
                Pos = "noun", Level = "A1", MeaningVi = "chưa duyệt", ReviewProvenance = "Imported" // MUST be excluded!
            }
        };

        // 1. Seed determinism: two runs with seed=123 produce identical order & choices
        var run1 = ExerciseGenerator.GenerateSession(pool, ExerciseMode.McqDeToVi, seed: 123);
        var run2 = ExerciseGenerator.GenerateSession(pool, ExerciseMode.McqDeToVi, seed: 123);
        Assert.Equal(run1.Select(x => x.ExerciseId), run2.Select(x => x.ExerciseId));
        Assert.All(run1, ex => Assert.NotEqual("w-unreviewed-imported", ex.WordId));

        // 2. Apfel MCQ must NOT include synonym "trái táo" as a distractor
        var apfelMcq = run1.Single(x => x.WordId == "w-apfel");
        Assert.Equal(4, apfelMcq.Choices!.Count);
        Assert.DoesNotContain("trái táo", apfelMcq.Choices);

        // 3. Missing plural skipped (w-tisch skipped, w-apfel & w-buch & w-schule included, w-unreviewed excluded)
        var pluralEx = ExerciseGenerator.GenerateSession(pool, ExerciseMode.Plural, seed: 7);
        Assert.DoesNotContain(pluralEx, e => e.WordId == "w-tisch");
        Assert.DoesNotContain(pluralEx, e => e.WordId == "w-unreviewed-imported");
        Assert.Contains(pluralEx, e => e.WordId == "w-apfel" && e.ExpectedAnswer == "Äpfel");

        // 4. Verb auxiliary & Partizip II skip verbs with missing fields
        var auxEx = ExerciseGenerator.GenerateSession(pool, ExerciseMode.AuxiliaryHabenSein, seed: 7);
        Assert.Single(auxEx);
        Assert.Equal("w-gehen", auxEx[0].WordId);
        Assert.Equal("sein", auxEx[0].ExpectedAnswer);

        var p2Ex = ExerciseGenerator.GenerateSession(pool, ExerciseMode.PartizipII, seed: 7);
        Assert.Single(p2Ex);
        Assert.Equal("gegangen", p2Ex[0].ExpectedAnswer);

        // 5. Insufficient MCQ distractor pool (< 3) cleanly returns empty list
        var tinyMcq = ExerciseGenerator.GenerateSession(pool.Take(2).ToList(), ExerciseMode.McqDeToVi, seed: 1);
        Assert.Empty(tinyMcq);
    }

    [Fact]
    public async Task LearningApi_IdempotentEventRetryNeverDoubleCounts_AndKeepsSkillsSeparate()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        var evArticle = new RecordLearningEventRequest
        {
            EventId = "ev-apfel-art-1",
            DeviceId = "dev-laptop",
            WordId = "w-apfel",
            Skill = LearningSkill.Article,
            Mode = ExerciseMode.Article,
            Rating = FsrsRating.Again,
            Outcome = "incorrect",
            OccurredAtUtc = factory.Clock.UtcNow
        };
        var evMeaning = new RecordLearningEventRequest
        {
            EventId = "ev-apfel-mean-1",
            DeviceId = "dev-laptop",
            WordId = "w-apfel",
            Skill = LearningSkill.Meaning,
            Mode = ExerciseMode.Flashcard,
            Rating = FsrsRating.Easy,
            Outcome = "correct",
            OccurredAtUtc = factory.Clock.UtcNow
        };

        // First push + retry with exact same EventId -> DuplicateReplay, Reps STILL 1!
        var r1 = await (await clientA.PostAsJsonAsync("/api/v1/learning/events", evArticle)).Content.ReadFromJsonAsync<RecordLearningEventResponse>(JsonOpts);
        var r1Retry = await (await clientA.PostAsJsonAsync("/api/v1/learning/events", evArticle)).Content.ReadFromJsonAsync<RecordLearningEventResponse>(JsonOpts);
        Assert.Equal("Applied", r1!.Status);
        Assert.Equal("DuplicateReplay", r1Retry!.Status);
        Assert.Equal(1, r1Retry.CardState.Reps);
        Assert.Equal(1, r1Retry.CardState.Lapses);

        // Record separate Meaning skill for SAME word w-apfel
        var r2 = await clientA.PostAsJsonAsync("/api/v1/learning/events", evMeaning);
        Assert.Equal(HttpStatusCode.OK, r2.StatusCode);

        // GET /api/v1/learning/cards returns 2 completely separate skill cards for w-apfel!
        var cards = await clientA.GetFromJsonAsync<List<FsrsCardState>>("/api/v1/learning/cards", JsonOpts);
        Assert.Equal(2, cards!.Count);
        var artCard = cards.Single(c => c.Skill == LearningSkill.Article);
        var meanCard = cards.Single(c => c.Skill == LearningSkill.Meaning);
        Assert.Equal(FsrsState.Learning, artCard.State);
        Assert.Equal(FsrsState.Review, meanCard.State);
        Assert.True(meanCard.ScheduledDays > artCard.ScheduledDays);
    }
}
