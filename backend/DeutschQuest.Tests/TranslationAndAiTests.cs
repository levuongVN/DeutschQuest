using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Services;
using DeutschQuest.Domain.AI;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Security;
using DeutschQuest.Domain.Translation;
using DeutschQuest.Infrastructure.AI;
using Microsoft.Extensions.Options;
using Xunit;

namespace DeutschQuest.Tests;

public sealed class TranslationAndAiTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private sealed class FixedClock(DateTimeOffset now) : IClock
    {
        public DateTimeOffset UtcNow => now;
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> handler) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            handler(request, cancellationToken);
    }

    [Fact]
    public void DeterministicGrader_GoldenCorpus_HandlesBothDirectionsVariantsAndUncertainty()
    {
        // 1. Exact accepted alternative (VI -> DE) -> Correct, NOT eligible for AI
        var r1 = DeterministicTranslationGrader.Grade(new DeterministicGradeRequest(
            "t1", TranslationDirection.ViToDe, "Tên tôi là Minh.", "Ich heiße Minh.",
            ["Mein Name ist Minh.", "Ich heiße Minh."]));
        Assert.Equal(TranslationOutcome.Correct, r1.Outcome);
        Assert.Equal(100, r1.Score);
        Assert.False(r1.EligibleForAiAdvisory);

        // 2. Personal variant accepted without penalty
        var r2 = DeterministicTranslationGrader.Grade(new DeterministicGradeRequest(
            "t1", TranslationDirection.ViToDe, "Tên tôi là Minh.", "Ich bin Minh.",
            ["Ich heiße Minh."], PersonalVariants: ["Ich bin Minh."]));
        Assert.Equal(TranslationOutcome.Correct, r2.Outcome);

        // 3. German capitalization difference -> NeedsReview (score null) + CAPITALIZATION tag
        var r3 = DeterministicTranslationGrader.Grade(new DeterministicGradeRequest(
            "t2", TranslationDirection.ViToDe, "Tôi uống cà phê.", "ich trinke kaffee.",
            ["Ich trinke Kaffee."]));
        Assert.Equal(TranslationOutcome.NeedsReview, r3.Outcome);
        Assert.Null(r3.Score);
        Assert.Contains(MistakeCategory.CAPITALIZATION, r3.DetectedTags);

        // 4. DE -> VI case-insensitive accepted
        var r4 = DeterministicTranslationGrader.Grade(new DeterministicGradeRequest(
            "t3", TranslationDirection.DeToVi, "Ich wohne in Berlin.", "tôi sống ở berlin",
            ["Tôi sống ở Berlin."]));
        Assert.Equal(TranslationOutcome.Correct, r4.Outcome);

        // 5. Article mismatch -> ARTICLE tag & NeedsReview (not falsely wrong on close sentence)
        var r5 = DeterministicTranslationGrader.Grade(new DeterministicGradeRequest(
            "t4", TranslationDirection.ViToDe, "Tôi giúp người bạn.", "Ich helfe den Freund.",
            ["Ich helfe dem Freund."]));
        Assert.Equal(TranslationOutcome.NeedsReview, r5.Outcome);
        Assert.Contains(MistakeCategory.ARTICLE, r5.DetectedTags);
    }

    [Fact]
    public async Task GeminiProvider_HttpContract_SendsKeyInHeaderOnly_AndHandlesSuccessAnd429Fallback()
    {
        string? capturedUrl = null;
        string? capturedHeaderKey = null;
        int callCount = 0;

        var handler = new StubHttpHandler((req, _) =>
        {
            callCount++;
            capturedUrl = req.RequestUri?.ToString();
            capturedHeaderKey = req.Headers.TryGetValues("x-goog-api-key", out var vals) ? vals.FirstOrDefault() : null;

            if (callCount == 1)
            {
                var geminiBody = JsonSerializer.Serialize(new
                {
                    candidates = new[]
                    {
                        new
                        {
                            content = new
                            {
                                parts = new[]
                                {
                                    new
                                    {
                                        text = JsonSerializer.Serialize(new
                                        {
                                            score = 82,
                                            advisoryOutcome = "NeedsReview",
                                            correctedSentence = "Ich helfe dem Freund.",
                                            naturalAlternative = "Ich unterstütze meinen Freund.",
                                            explanationVi = "Động từ helfen đi với Dativ nên dùng dem Freund.",
                                            errorTags = new[] { "ARTICLE", "CASE" },
                                            grammarRefs = new[] { "gram_dativ", "invented_bad_id" }
                                        })
                                    }
                                }
                            }
                        }
                    }
                });
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(geminiBody, Encoding.UTF8, "application/json")
                });
            }

            return Task.FromResult(new HttpResponseMessage((HttpStatusCode)429)
            {
                Content = new StringContent("{\"error\":\"RESOURCE_EXHAUSTED\"}", Encoding.UTF8, "application/json")
            });
        });

        var optsVal = new GeminiOptions
        {
            Enabled = true,
            ApiKey = "fake-test-key-never-in-url",
            Model = "gemini-2.5-flash",
            DailyUserLimit = 5,
            DailyProjectLimit = 10,
            MaxRetries = 1
        };
        var opts = Options.Create(optsVal);

        var provider = new GeminiProvider(new HttpClient(handler), opts);
        var quota = new AiQuotaService(optsVal, new FixedClock(new DateTimeOffset(2026, 12, 18, 10, 0, 0, TimeSpan.Zero)));
        var cache = new AiResultCache();
        var grading = new AiGradingService(provider, quota, cache, optsVal);
        var principal = new AuthenticatedPrincipal("uid-ai-test", "a@test.local", "User A", true);

        // Call 1: Real HTTP contract via test double -> valid structured feedback, invalid grammarRef filtered out
        var res1 = await grading.EvaluateAsync(principal, new TranslationEvaluateApiRequest(
            ItemId: "tr-1",
            Direction: TranslationDirection.ViToDe,
            SourcePrompt: "Tôi giúp bạn (email a@b.com)",
            UserAnswer: "Ich helfe den Freund.",
            AcceptedAnswers: ["Ich helfe dem Freund."],
            PersonalVariants: null,
            ValidGrammarIds: ["gram_dativ"],
            RequestAiAdvisory: true,
            ConsentGranted: true), CancellationToken.None);

        Assert.NotNull(res1.AiAdvisory);
        Assert.Equal(82, res1.AiAdvisory!.Score);
        Assert.True(res1.AiAdvisory.IsAdvisoryOnly);
        Assert.Single(res1.AiAdvisory.GrammarRefs);
        Assert.Equal("gram_dativ", res1.AiAdvisory.GrammarRefs[0]);
        Assert.NotNull(capturedUrl);
        Assert.DoesNotContain("fake-test-key", capturedUrl!, StringComparison.Ordinal);
        Assert.Equal("fake-test-key-never-in-url", capturedHeaderKey);
        Assert.Equal(1, res1.AiQuota.UserUsedToday);

        // Call 2: Same input -> served from UID-scoped cache, ZERO extra quota spent!
        var res2 = await grading.EvaluateAsync(principal, new TranslationEvaluateApiRequest(
            ItemId: "tr-1",
            Direction: TranslationDirection.ViToDe,
            SourcePrompt: "Tôi giúp bạn (email a@b.com)",
            UserAnswer: "Ich helfe den Freund.",
            AcceptedAnswers: ["Ich helfe dem Freund."],
            PersonalVariants: null,
            ValidGrammarIds: ["gram_dativ"],
            RequestAiAdvisory: true,
            ConsentGranted: true), CancellationToken.None);

        Assert.True(res2.AiAdvisory!.FromCache);
        Assert.Equal(1, res2.AiQuota.UserUsedToday);
        Assert.Equal(1, callCount);

        // Call 3: Different input hits 429 -> fail-closed safe fallback (no paid fallback, no double retry on 429)
        var res3 = await grading.EvaluateAsync(principal, new TranslationEvaluateApiRequest(
            ItemId: "tr-2",
            Direction: TranslationDirection.ViToDe,
            SourcePrompt: "Tôi đi làm.",
            UserAnswer: "Ich gehe Arbeit.",
            AcceptedAnswers: ["Ich gehe zur Arbeit."],
            PersonalVariants: null,
            ValidGrammarIds: ["gram_dativ"],
            RequestAiAdvisory: true,
            ConsentGranted: true), CancellationToken.None);

        Assert.NotNull(res3.AiAdvisory!.FallbackReason);
        Assert.Null(res3.AiAdvisory.Score);
        Assert.Equal(2, res3.AiQuota.UserUsedToday);
    }

    [Fact]
    public void AiResponseValidator_RedactsPiiAndRejectsOutOfRangeScore()
    {
        var redacted = AiResponseValidator.RedactPii("Liên hệ test@example.com hoặc +84 912 345 678");
        Assert.Contains("[REDACTED_EMAIL]", redacted);
        Assert.Contains("[REDACTED_PHONE]", redacted);

        var (valid, _, err) = AiResponseValidator.ValidateAndParse("{\"score\":150,\"explanationVi\":\"bad\"}", [], "gemini-2.5-flash");
        Assert.False(valid);
        Assert.Contains("0..100", err!);
    }

    [Fact]
    public async Task Api_TranslationEvaluateAndMistakeBook_WorkEndToEndWithoutApiKey()
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "token-user-a");

        var quota = await client.GetFromJsonAsync<AiQuotaStatusDto>("/api/v1/ai/quota");
        Assert.NotNull(quota);
        Assert.Equal("gemini-flash-lite-latest", quota!.Model);

        var evalRes = await client.PostAsJsonAsync("/api/v1/translation/evaluate", new TranslationEvaluateApiRequest(
            ItemId: "tr-api-1",
            Direction: TranslationDirection.ViToDe,
            SourcePrompt: "Tôi sống ở Hà Nội.",
            UserAnswer: "Ich wohne in Hanoi.",
            AcceptedAnswers: ["Ich wohne in Hanoi."],
            PersonalVariants: null,
            ValidGrammarIds: ["gram_v2"],
            RequestAiAdvisory: true,
            ConsentGranted: true));
        Assert.Equal(HttpStatusCode.OK, evalRes.StatusCode);

        var mistakeId = $"m-{Guid.NewGuid():N}"[..12];
        var mRes = await client.PostAsJsonAsync("/api/v1/mistakes", new UpsertMistakeRequest(
            MistakeId: mistakeId,
            ItemId: "tr-api-2",
            Direction: TranslationDirection.ViToDe,
            Level: "A1",
            SourcePrompt: "Tôi giúp người bạn.",
            UserAnswer: "Ich helfe den Freund.",
            ExpectedAnswer: "Ich helfe dem Freund.",
            Categories: [MistakeCategory.ARTICLE, MistakeCategory.CASE],
            ExplanationVi: "helfen đi với Dativ (dem Freund).",
            LinkedGrammarId: "gram_dativ",
            Resolved: false,
            RetryCount: 0));
        Assert.Equal(HttpStatusCode.OK, mRes.StatusCode);

        var mistakes = await client.GetFromJsonAsync<List<MistakeRecord>>("/api/v1/mistakes");
        Assert.NotNull(mistakes);
        Assert.Contains(mistakes!, m => m.MistakeId == mistakeId && m.Categories.Contains(MistakeCategory.ARTICLE));
    }
}
