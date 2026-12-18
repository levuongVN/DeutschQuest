using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Services;
using DeutschQuest.Domain.AI;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Infrastructure.AI;
using Microsoft.Extensions.Options;
using Xunit;

namespace DeutschQuest.Tests;

public sealed class AiAssistantAndAnalyzerTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private sealed class FixedClock(DateTimeOffset now) : IClock
    {
        public DateTimeOffset UtcNow => now;
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> fn) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            fn(request, cancellationToken);
    }

    [Fact]
    public void SentenceSpanValidator_ValidatesCanonicalExample_AndRejectsOverlapOrBadOffsetsWithUmlauts()
    {
        // Canonical example from PHASE_07B.md
        var canonical = "Gestern habe ich meinem Freund ein Buch geschenkt.";
        var analysis = SentenceSpanValidator.AnalyzeOfflineFallback(
            canonical,
            ["gram_v2", "gram_dativ", "gram_akk", "gram_perfekt"]);

        Assert.Equal(6, analysis.Spans.Count);
        Assert.Contains(analysis.Spans, s => s.Surface == "Gestern" && s.Role == "Time");
        Assert.Contains(analysis.Spans, s => s.Surface == "habe" && s.Role == "VerbV2");
        Assert.Contains(analysis.Spans, s => s.Surface == "ich" && s.GrammaticalCase == "Nominativ");
        Assert.Contains(analysis.Spans, s => s.Surface == "meinem Freund" && s.GrammaticalCase == "Dativ");
        Assert.Contains(analysis.Spans, s => s.Surface == "ein Buch" && s.GrammaticalCase == "Akkusativ");
        Assert.Contains(analysis.Spans, s => s.Surface == "geschenkt" && s.Role == "PartizipII");

        // Reject overlapping and out-of-bounds spans on umlaut sentence
        var umlautSentence = "Ich möchte Bücher für Übermorgen.";
        var (valid, clean, errors) = SentenceSpanValidator.ValidateSpans(
            umlautSentence,
            [
                new SentenceSpanDto(0, 3, "Ich", "ich", "Subject", "Nominativ", "ok", "gram_v2"),
                new SentenceSpanDto(2, 10, "overlap", "x", "Token", "None", "bad", null),
                new SentenceSpanDto(0, 999, "oob", "x", "Token", "None", "bad", "invented_grammar"),
            ],
            ["gram_v2"]);

        Assert.False(valid);
        Assert.Equal(2, errors.Count);
        Assert.Single(clean);
        Assert.Equal("Ich", clean[0].Surface);
        Assert.Equal("gram_v2", clean[0].LinkedGrammarId);
    }

    [Fact]
    public async Task AssistantService_SupportsAll10Intents_FiltersGrammarRefs_AndMarksDraftsOnly()
    {
        Assert.Equal(10, Enum.GetValues<AssistantIntent>().Length);

        var handler = new StubHttpHandler((_, _) =>
        {
            var body = JsonSerializer.Serialize(new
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
                                        answerVi = "helfen luôn đi với Dativ (giúp ai).",
                                        grammarRefs = new[] { "gram_dativ", "unknown_ref" },
                                        drafts = new[]
                                        {
                                            new
                                            {
                                                draftType = "exercise",
                                                prompt = "Ich helfe ___ (der) Mann.",
                                                suggestedAnswer = "dem",
                                                noteVi = "Draft để kiểm tra"
                                            }
                                        }
                                    })
                                }
                            }
                        }
                    }
                }
            });
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            });
        });

        var optsVal = new GeminiOptions { Enabled = true, ApiKey = "test-key", Model = "gemini-2.5-flash" };
        var provider = new GeminiProvider(new HttpClient(handler), Options.Create(optsVal));
        var quota = new AiQuotaService(optsVal, new FixedClock(new DateTimeOffset(2026, 12, 18, 12, 0, 0, TimeSpan.Zero)));
        var svc = new AiAssistantService(provider, quota);
        var principal = new AuthenticatedPrincipal("uid-p7b", "u@test.local", "User", true);

        var resp = await svc.AskAssistantAsync(principal, new AssistantApiRequest(
            Intent: AssistantIntent.GenerateExerciseDraft,
            UserQuery: "Tạo 1 bài tập Dativ với helfen",
            Context: new AssistantMinimalContext("A1", "a1-2-kapitel-8", "helfen", "Dativ", "CASE"),
            ValidGrammarIds: ["gram_dativ"],
            ConsentGranted: true), CancellationToken.None);

        Assert.True(resp.IsAdvisoryOnly);
        Assert.Single(resp.GrammarRefs);
        Assert.Equal("gram_dativ", resp.GrammarRefs[0]);
        Assert.Single(resp.Drafts);
        Assert.True(resp.Drafts[0].IsDraftOnly);
    }

    [Fact]
    public async Task Api_AssistantAndSentenceAnalyzer_ReturnSafeOfflineFallbackWhenNoKey()
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "token-user-a");

        var assistRes = await client.PostAsJsonAsync("/api/v1/ai/assistant", new AssistantApiRequest(
            Intent: AssistantIntent.ExplainWord,
            UserQuery: "Phân biệt kennen và wissen",
            Context: new AssistantMinimalContext("A1", "a1-1-kapitel-1"),
            ValidGrammarIds: ["gram_v2"],
            ConsentGranted: true));
        Assert.Equal(HttpStatusCode.OK, assistRes.StatusCode);

        var analyzeRes = await client.PostAsJsonAsync("/api/v1/ai/analyze-sentence", new SentenceAnalyzeApiRequest(
            Sentence: "Gestern habe ich meinem Freund ein Buch geschenkt.",
            ValidGrammarIds: ["gram_v2", "gram_dativ", "gram_akk", "gram_perfekt"],
            RequestAi: false,
            ConsentGranted: false));
        Assert.Equal(HttpStatusCode.OK, analyzeRes.StatusCode);
        var analyzed = await analyzeRes.Content.ReadFromJsonAsync<SentenceAnalysisDto>();
        Assert.NotNull(analyzed);
        Assert.Equal(6, analyzed!.Spans.Count);
    }
}
