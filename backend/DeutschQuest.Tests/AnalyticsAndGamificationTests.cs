using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using DeutschQuest.Application.Services;
using DeutschQuest.Domain.Analytics;
using DeutschQuest.Domain.Learning;
using Xunit;

namespace DeutschQuest.Tests;

public sealed class AnalyticsAndGamificationTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private static readonly DateTimeOffset Now = new(2026, 12, 19, 10, 0, 0, TimeSpan.Zero);

    private static LearningEvent MakeEvent(string id, string wordId, LearningSkill skill, string outcome, int daysAgo = 0) =>
        new()
        {
            EventId = id,
            DeviceId = "dev-p8",
            WordId = wordId,
            Skill = skill,
            Mode = ExerciseMode.Article,
            Rating = outcome == "correct" ? FsrsRating.Good : FsrsRating.Again,
            Outcome = outcome,
            HintsUsed = 0,
            OccurredAtUtc = Now.AddDays(-daysAgo),
            ReceivedAtUtc = Now.AddDays(-daysAgo),
            ContentVersion = "personal-v1",
            GenerationVersion = "exgen-v1.0.0",
            Reliability = "confirmed"
        };

    [Fact]
    public void MasteryAndWeakness_NoTwoSuccessMastery_AndApfelArticleWeaknessDistinctFromMeaning()
    {
        var events = new[]
        {
            // Only 2 successes on Plural -> InsufficientEvidence (NOT mastered, NOT weak!)
            MakeEvent("e1", "w-buch", LearningSkill.Plural, "correct"),
            MakeEvent("e2", "w-buch", LearningSkill.Plural, "correct"),

            // Apfel Meaning: 3/3 correct -> Strong!
            MakeEvent("e3", "w-apfel", LearningSkill.Meaning, "correct"),
            MakeEvent("e4", "w-apfel", LearningSkill.Meaning, "correct"),
            MakeEvent("e5", "w-apfel", LearningSkill.Meaning, "correct"),

            // Apfel Article: 1/4 correct -> Weak on Article ONLY!
            MakeEvent("e6", "w-apfel", LearningSkill.Article, "incorrect"),
            MakeEvent("e7", "w-apfel", LearningSkill.Article, "incorrect"),
            MakeEvent("e8", "w-apfel", LearningSkill.Article, "incorrect"),
            MakeEvent("e9", "w-apfel", LearningSkill.Article, "correct"),
        };

        var mastery = LearningAnalyticsEngine.ComputeSkillMastery(events, Now);
        var plural = mastery.Single(m => m.Skill == LearningSkill.Plural);
        Assert.Equal(EvidenceConfidence.InsufficientEvidence, plural.Confidence);
        Assert.Null(plural.MasteryScore);
        Assert.False(plural.IsWeak);

        var weaknesses = LearningAnalyticsEngine.DetectWeaknesses(events);
        Assert.Single(weaknesses);
        Assert.Equal("w-apfel", weaknesses[0].WordId);
        Assert.Equal(LearningSkill.Article, weaknesses[0].Skill);

        // Configurable weights normalize cleanly & prioritize weakness
        var customWeights = new RecommendationWeights(70, 15, 10, 5).Normalize();
        Assert.Equal(1.0, customWeights.Weakness + customWeights.ForgettingRisk + customWeights.LevelFit + customWeights.UserGoal, 3);
        var plan = LearningAnalyticsEngine.BuildDailyPlan(mastery, weaknesses, dueCardsCount: 3, "a1-1-kapitel-1", customWeights);
        Assert.Equal("fix_weakness", plan[0].ActionType);
    }

    [Fact]
    public void GamificationLedger_IdempotentXp_StreakFreeze_AndAtomicShopPurchase()
    {
        var init = GamificationLedger.CreateInitial(Now);
        Assert.Equal(50, init.Muenzen);
        Assert.Equal(1, init.StreakFreezes);

        // Day 1 reward + duplicate event replay -> zero double XP!
        var d1 = GamificationLedger.ApplyLearningReward(init, "ev-1", 30, 10, new DateOnly(2026, 12, 16), Now);
        var d1Dup = GamificationLedger.ApplyLearningReward(d1, "ev-1", 30, 10, new DateOnly(2026, 12, 16), Now);
        Assert.Equal(30, d1Dup.TotalXp);
        Assert.Equal(60, d1Dup.Muenzen);
        Assert.Equal(1, d1Dup.StreakDays);

        // Skip Dec 17 -> active on Dec 18 consumes 1 Streak Freeze and preserves streak!
        var d3 = GamificationLedger.ApplyLearningReward(d1Dup, "ev-2", 25, 10, new DateOnly(2026, 12, 18), Now);
        Assert.Equal(2, d3.StreakDays);
        Assert.Equal(0, d3.StreakFreezes);
        Assert.Contains("first-50-xp", d3.UnlockedAchievements);

        // Buy outfit-scarf (40 Münzen from 70 -> 30 left)
        var (ok1, _, afterBuy) = GamificationLedger.BuyShopItem(d3, "outfit-scarf", Now);
        Assert.True(ok1);
        Assert.Equal(30, afterBuy.Muenzen);
        Assert.Contains("outfit-scarf", afterBuy.OwnedItemIds);

        // Attempt to buy outfit-backpack (60 Münzen > 30) -> rejected atomically, balance unchanged!
        var (ok2, err2, unchanged) = GamificationLedger.BuyShopItem(afterBuy, "outfit-backpack", Now);
        Assert.False(ok2);
        Assert.Contains("Không đủ Münzen", err2!);
        Assert.Equal(30, unchanged.Muenzen);
    }

    [Fact]
    public async Task Api_AnalyticsOverviewAndGamificationShop_WorkEndToEnd()
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "token-user-a");

        var overview = await client.GetFromJsonAsync<AnalyticsOverviewResponse>("/api/v1/analytics/overview");
        Assert.NotNull(overview);
        Assert.NotEmpty(overview!.DailyPlan);

        var buyRes = await client.PostAsJsonAsync("/api/v1/gamification/shop/buy", new BuyShopItemRequest("streak-freeze"));
        Assert.Equal(HttpStatusCode.OK, buyRes.StatusCode);
        var updated = await buyRes.Content.ReadFromJsonAsync<GamificationProfileRecord>();
        Assert.NotNull(updated);
        Assert.Equal(20, updated!.Muenzen); // 50 - 30
        Assert.Equal(2, updated.StreakFreezes);
    }
}
