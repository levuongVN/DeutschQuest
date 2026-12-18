using System.Text.Json.Serialization;
using DeutschQuest.Domain.Learning;

namespace DeutschQuest.Domain.Analytics;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum EvidenceConfidence
{
    InsufficientEvidence,
    Low,
    Medium,
    High
}

public sealed record SkillMasterySummary(
    LearningSkill Skill,
    int SampleCount,
    double? MasteryScore, // null when SampleCount < 3 (never promote from 1-2 successes!)
    EvidenceConfidence Confidence,
    string Trend, // "Improving" | "Stable" | "Declining" | "Unknown"
    bool IsWeak);

public sealed record WordSkillWeakness(
    string WordId,
    LearningSkill Skill,
    int SampleCount,
    double AccuracyRate,
    string ReasonVi);

public sealed record RecommendationWeights(
    double Weakness = 0.35,
    double ForgettingRisk = 0.30,
    double LevelFit = 0.20,
    double UserGoal = 0.15)
{
    public RecommendationWeights Normalize()
    {
        var w = Math.Max(0, Weakness);
        var f = Math.Max(0, ForgettingRisk);
        var l = Math.Max(0, LevelFit);
        var g = Math.Max(0, UserGoal);
        var sum = w + f + l + g;
        if (sum <= 0.0001) return new RecommendationWeights();
        return new RecommendationWeights(
            Math.Round(w / sum, 4),
            Math.Round(f / sum, 4),
            Math.Round(l / sum, 4),
            Math.Round(g / sum, 4));
    }
}

public sealed record DailyPlanRecommendationItem(
    string Id,
    string ActionType, // "review_due" | "fix_weakness" | "kapitel_lesson" | "new_vocab"
    string TitleVi,
    string Route,
    double PriorityScore,
    string ReasonVi,
    int EstimatedMinutes);

public sealed record AnalyticsOverviewResponse(
    IReadOnlyList<SkillMasterySummary> SkillMastery,
    IReadOnlyList<WordSkillWeakness> Weaknesses,
    RecommendationWeights AppliedWeights,
    bool IsColdStart,
    IReadOnlyList<DailyPlanRecommendationItem> DailyPlan);

public sealed record ShopItemInfo(
    string ItemId,
    string NameVi,
    string DescriptionVi,
    string Category, // "outfit" | "freeze"
    int CostMuenzen);

public sealed record GamificationProfileRecord(
    int TotalXp,
    int Level,
    int Muenzen,
    int StreakDays,
    int StreakFreezes,
    string? LastActiveLocalDate,
    string EquippedOutfitId,
    IReadOnlyList<string> OwnedItemIds,
    IReadOnlyList<string> AwardedEventIds,
    IReadOnlyList<string> UnlockedAchievements,
    DateTimeOffset UpdatedAtUtc);

public static class LearningAnalyticsEngine
{
    public const int MinSamplesForMastery = 3;

    public static IReadOnlyList<SkillMasterySummary> ComputeSkillMastery(
        IEnumerable<LearningEvent> events,
        DateTimeOffset nowUtc)
    {
        var deduped = events
            .GroupBy(e => e.EventId, StringComparer.Ordinal)
            .Select(g => g.First())
            .Where(e => !string.Equals(e.Reliability, "ai_only", StringComparison.OrdinalIgnoreCase))
            .OrderBy(e => e.OccurredAtUtc)
            .ToList();

        var results = new List<SkillMasterySummary>();
        foreach (var skill in Enum.GetValues<LearningSkill>())
        {
            var skEvents = deduped.Where(e => e.Skill == skill).ToList();
            int n = skEvents.Count;
            if (n < MinSamplesForMastery)
            {
                results.Add(new SkillMasterySummary(skill, n, null, EvidenceConfidence.InsufficientEvidence, "Unknown", IsWeak: false));
                continue;
            }

            // Recency-weighted & hint-penalized score (0..100)
            double weightedSum = 0;
            double totalWeight = 0;
            foreach (var ev in skEvents)
            {
                var daysAgo = Math.Max(0, (nowUtc - ev.OccurredAtUtc).TotalDays);
                var recencyWeight = Math.Exp(-daysAgo / 30.0);
                var raw = ev.Outcome == "correct" ? 1.0 : ev.Outcome == "needs_review" ? 0.5 : 0.0;
                var hintPenalty = Math.Min(0.3, ev.HintsUsed * 0.1);
                var adjusted = Math.Max(0, raw - hintPenalty);
                weightedSum += adjusted * recencyWeight;
                totalWeight += recencyWeight;
            }

            var score = Math.Round((weightedSum / Math.Max(0.0001, totalWeight)) * 100.0, 1);
            var confidence = n >= 10 ? EvidenceConfidence.High : n >= 5 ? EvidenceConfidence.Medium : EvidenceConfidence.Low;

            // Trend: compare last half vs first half
            var half = n / 2;
            var firstAcc = skEvents.Take(half).Average(e => e.Outcome == "correct" ? 1.0 : 0.0);
            var secondAcc = skEvents.Skip(half).Average(e => e.Outcome == "correct" ? 1.0 : 0.0);
            var trend = secondAcc - firstAcc > 0.1 ? "Improving" : firstAcc - secondAcc > 0.1 ? "Declining" : "Stable";

            results.Add(new SkillMasterySummary(skill, n, score, confidence, trend, IsWeak: score < 65.0));
        }

        return results;
    }

    /// <summary>
    /// Detects word+skill specific weaknesses (e.g. Apfel Article weak while Meaning strong).
    /// Unknown (< 3 events) is NEVER classified as weak.
    /// </summary>
    public static IReadOnlyList<WordSkillWeakness> DetectWeaknesses(IEnumerable<LearningEvent> events)
    {
        var deduped = events
            .GroupBy(e => e.EventId, StringComparer.Ordinal)
            .Select(g => g.First())
            .Where(e => !string.Equals(e.Reliability, "ai_only", StringComparison.OrdinalIgnoreCase))
            .ToList();

        var weaknesses = new List<WordSkillWeakness>();
        foreach (var group in deduped.GroupBy(e => (e.WordId, e.Skill)))
        {
            var list = group.ToList();
            if (list.Count < MinSamplesForMastery) continue; // Unknown is NOT weak!

            var acc = list.Average(e => e.Outcome == "correct" ? 1.0 : 0.0);
            if (acc < 0.65)
            {
                weaknesses.Add(new WordSkillWeakness(
                    WordId: group.Key.WordId,
                    Skill: group.Key.Skill,
                    SampleCount: list.Count,
                    AccuracyRate: Math.Round(acc * 100, 1),
                    ReasonVi: $"Độ chính xác kỹ năng {group.Key.Skill} mới đạt {Math.Round(acc * 100)}% qua {list.Count} lượt xác nhận."));
            }
        }

        return weaknesses.OrderBy(w => w.AccuracyRate).ThenByDescending(w => w.SampleCount).ToList();
    }

    public static IReadOnlyList<DailyPlanRecommendationItem> BuildDailyPlan(
        IReadOnlyList<SkillMasterySummary> skillMastery,
        IReadOnlyList<WordSkillWeakness> weaknesses,
        int dueCardsCount,
        string activeKapitelId,
        RecommendationWeights? weightsInput = null)
    {
        var w = (weightsInput ?? new RecommendationWeights()).Normalize();
        var items = new List<DailyPlanRecommendationItem>();
        bool isColdStart = skillMastery.All(s => s.SampleCount < MinSamplesForMastery);

        if (dueCardsCount > 0)
        {
            var score = Math.Round((w.ForgettingRisk * 100) + (w.UserGoal * 40), 1);
            items.Add(new DailyPlanRecommendationItem(
                Id: "rec-due-fsrs",
                ActionType: "review_due",
                TitleVi: $"Ôn {dueCardsCount} thẻ FSRS đến hạn",
                Route: "/flashcards",
                PriorityScore: score,
                ReasonVi: $"Trọng số nguy cơ quên ({Math.Round(w.ForgettingRisk * 100)}%): giữ trí nhớ dài hạn trước khi học thêm từ mới.",
                EstimatedMinutes: Math.Clamp(dueCardsCount, 3, 10)));
        }

        if (weaknesses.Count > 0)
        {
            var top = weaknesses[0];
            var score = Math.Round((w.Weakness * 100) + (w.LevelFit * 35), 1);
            items.Add(new DailyPlanRecommendationItem(
                Id: $"rec-weak-{top.WordId}-{top.Skill}",
                ActionType: "fix_weakness",
                TitleVi: $"Củng cố điểm yếu kỹ năng {top.Skill} ({weaknesses.Count} mục)",
                Route: "/flashcards",
                PriorityScore: score,
                ReasonVi: $"Trọng số điểm yếu ({Math.Round(w.Weakness * 100)}%): {top.ReasonVi}",
                EstimatedMinutes: 5));
        }

        items.Add(new DailyPlanRecommendationItem(
            Id: $"rec-kapitel-{activeKapitelId}",
            ActionType: "kapitel_lesson",
            TitleVi: isColdStart
                ? $"Bắt đầu lộ trình chương hiện tại ({activeKapitelId})"
                : $"Luyện dịch & Ngữ pháp theo chương ({activeKapitelId})",
            Route: "/translation",
            PriorityScore: Math.Round((w.LevelFit * 100) + (w.UserGoal * 50), 1),
            ReasonVi: isColdStart
                ? "Chế độ Cold Start (chưa đủ dữ liệu lịch sử): bắt đầu từ Kapitel đang học với khối lượng vừa phải."
                : $"Trọng số phù hợp trình độ ({Math.Round(w.LevelFit * 100)}%) & mục tiêu ({Math.Round(w.UserGoal * 100)}%).",
            EstimatedMinutes: 7));

        return items.OrderByDescending(x => x.PriorityScore).ToList();
    }
}

public static class GamificationLedger
{
    public static readonly IReadOnlyList<ShopItemInfo> ShopCatalog =
    [
        new("outfit-default", "Áo khoác xanh Fritz (Mặc định)", "Trang phục thám hiểm mặc định của cáo Fritz.", "outfit", 0),
        new("outfit-scarf", "Khăn choàng mùa đông Berlin", "Giữ ấm cho Fritz khi chinh phục chặng Berlin.", "outfit", 40),
        new("outfit-backpack", "Ba lô du học Ausbildung", "Ba lô sổ tay gọn gàng cho hành trình sang Đức.", "outfit", 60),
        new("streak-freeze", "Đóng băng Streak (1 ngày)", "Bảo vệ chuỗi ngày học khi bạn có việc bận đột xuất.", "freeze", 30)
    ];

    public static GamificationProfileRecord CreateInitial(DateTimeOffset nowUtc) =>
        new(
            TotalXp: 0,
            Level: 1,
            Muenzen: 50, // Welcome virtual coins (0 real money)
            StreakDays: 0,
            StreakFreezes: 1,
            LastActiveLocalDate: null,
            EquippedOutfitId: "outfit-default",
            OwnedItemIds: ["outfit-default"],
            AwardedEventIds: [],
            UnlockedAchievements: [],
            UpdatedAtUtc: nowUtc);

    /// <summary>
    /// Idempotently awards XP & Münzen for a learning event ID and updates explicit local-calendar streak.
    /// Duplicate eventId produces ZERO state change.
    /// </summary>
    public static GamificationProfileRecord ApplyLearningReward(
        GamificationProfileRecord current,
        string eventId,
        int xpDelta,
        int muenzenDelta,
        DateOnly activeLocalDate,
        DateTimeOffset nowUtc)
    {
        if (current.AwardedEventIds.Contains(eventId, StringComparer.Ordinal))
            return current; // Strict idempotency: no double XP!

        var nextXp = current.TotalXp + Math.Max(0, xpDelta);
        var nextLevel = (nextXp / 100) + 1;
        var nextMuenzen = current.Muenzen + Math.Max(0, muenzenDelta);

        int nextStreak = current.StreakDays;
        int nextFreezes = current.StreakFreezes;
        var dateStr = activeLocalDate.ToString("yyyy-MM-dd");

        if (string.IsNullOrEmpty(current.LastActiveLocalDate))
        {
            nextStreak = 1;
        }
        else if (DateOnly.TryParse(current.LastActiveLocalDate, out var prevDate))
        {
            var gapDays = activeLocalDate.DayNumber - prevDate.DayNumber;
            if (gapDays == 1)
            {
                nextStreak = current.StreakDays + 1;
            }
            else if (gapDays == 2 && nextFreezes > 0)
            {
                // Missed 1 day -> automatically consume 1 Streak Freeze to preserve streak!
                nextFreezes--;
                nextStreak = current.StreakDays + 1;
            }
            else if (gapDays > 1)
            {
                nextStreak = 1;
            }
        }

        var achievements = new HashSet<string>(current.UnlockedAchievements, StringComparer.Ordinal);
        if (nextXp >= 50) achievements.Add("first-50-xp");
        if (nextStreak >= 3) achievements.Add("streak-3-days");

        return current with
        {
            TotalXp = nextXp,
            Level = nextLevel,
            Muenzen = nextMuenzen,
            StreakDays = nextStreak,
            StreakFreezes = nextFreezes,
            LastActiveLocalDate = dateStr,
            AwardedEventIds = [.. current.AwardedEventIds, eventId],
            UnlockedAchievements = achievements.OrderBy(x => x, StringComparer.Ordinal).ToList(),
            UpdatedAtUtc = nowUtc
        };
    }

    public static (bool Ok, string? Error, GamificationProfileRecord Updated) BuyShopItem(
        GamificationProfileRecord current,
        string itemId,
        DateTimeOffset nowUtc)
    {
        var item = ShopCatalog.FirstOrDefault(x => string.Equals(x.ItemId, itemId, StringComparison.Ordinal));
        if (item is null)
            return (false, $"Vật phẩm '{itemId}' không tồn tại.", current);

        if (item.Category == "outfit" && current.OwnedItemIds.Contains(item.ItemId, StringComparer.Ordinal))
            return (false, "Bạn đã sở hữu trang phục này rồi.", current);

        if (current.Muenzen < item.CostMuenzen)
            return (false, $"Không đủ Münzen (cần {item.CostMuenzen}, hiện có {current.Muenzen}).", current);

        var nextMuenzen = current.Muenzen - item.CostMuenzen;
        var nextOwned = item.Category == "outfit"
            ? current.OwnedItemIds.Append(item.ItemId).Distinct(StringComparer.Ordinal).ToList()
            : current.OwnedItemIds;
        var nextFreezes = item.Category == "freeze" ? current.StreakFreezes + 1 : current.StreakFreezes;

        return (true, null, current with
        {
            Muenzen = nextMuenzen,
            OwnedItemIds = nextOwned,
            StreakFreezes = nextFreezes,
            UpdatedAtUtc = nowUtc
        });
    }
}
