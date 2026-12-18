namespace DeutschQuest.Domain.Learning;

/// <summary>
/// Canonical deterministic FSRS-5 reference scheduler (UTC-only, separate per wordId + skill).
/// Uses standard FSRS-5 default weights (w0..w18) and target retention R = 0.90.
/// </summary>
public static class FsrsScheduler
{
    public const double DefaultRequestRetention = 0.90;
    public const int MaximumIntervalDays = 36500;
    private const double Factor = 19.0 / 81.0;
    private const double Decay = -0.5;

    // Standard FSRS-5 default parameter weights (w0..w18)
    public static readonly double[] DefaultWeights =
    [
        0.40255, 1.18385, 3.173, 15.69105,
        7.1949, 0.5345, 1.4604, 0.0046,
        1.54575, 0.1192, 1.01925, 1.9395,
        0.11, 0.29605, 2.2698, 0.2315,
        2.9898, 0.51655, 0.6621
    ];

    public static FsrsCardState Schedule(
        FsrsCardState card,
        FsrsRating rating,
        DateTimeOffset reviewedAtUtc,
        double requestRetention = DefaultRequestRetention)
    {
        var w = DefaultWeights;
        var utcReview = reviewedAtUtc.ToUniversalTime();
        var ratingInt = (int)rating;

        double elapsedDays = card.LastReviewAtUtc.HasValue
            ? Math.Max(0.0, (utcReview - card.LastReviewAtUtc.Value.ToUniversalTime()).TotalDays)
            : 0.0;

        double nextStability;
        double nextDifficulty;
        FsrsState nextState;
        int nextLapses = card.Lapses;

        if (card.State == FsrsState.New || card.Reps == 0)
        {
            nextStability = InitStability(ratingInt, w);
            nextDifficulty = InitDifficulty(ratingInt, w);
            nextState = rating == FsrsRating.Again ? FsrsState.Learning : FsrsState.Review;
            if (rating == FsrsRating.Again) nextLapses++;
        }
        else
        {
            var r = ForgettingCurve(elapsedDays, Math.Max(0.1, card.Stability));
            nextDifficulty = NextDifficulty(card.Difficulty, ratingInt, w);

            if (rating == FsrsRating.Again)
            {
                nextLapses++;
                nextState = FsrsState.Relearning;
                nextStability = NextForgetStability(nextDifficulty, card.Stability, r, w);
            }
            else
            {
                nextState = FsrsState.Review;
                nextStability = NextRecallStability(nextDifficulty, card.Stability, r, ratingInt, w);
            }
        }

        nextStability = Math.Round(Math.Max(0.1, nextStability), 4);
        nextDifficulty = Math.Round(Math.Clamp(nextDifficulty, 1.0, 10.0), 4);

        int scheduledDays = rating == FsrsRating.Again
            ? 0
            : NextInterval(nextStability, requestRetention);

        var dueAtUtc = rating == FsrsRating.Again
            ? utcReview.AddMinutes(10)
            : utcReview.AddDays(scheduledDays);

        return card with
        {
            State = nextState,
            Stability = nextStability,
            Difficulty = nextDifficulty,
            Reps = card.Reps + 1,
            Lapses = nextLapses,
            ElapsedDays = Math.Round(elapsedDays, 4),
            ScheduledDays = scheduledDays,
            DueAtUtc = dueAtUtc,
            LastReviewAtUtc = utcReview,
            AlgorithmVersion = FsrsCardState.CurrentAlgorithmVersion,
            Revision = card.Revision + 1
        };
    }

    /// <summary>
    /// Canonical deterministic replay for concurrent / multi-device events:
    /// deduplicates by EventId, sorts strictly by (OccurredAtUtc, EventId), and recomputes card state.
    /// </summary>
    public static FsrsCardState ReplayCanonical(
        string wordId,
        LearningSkill skill,
        IEnumerable<LearningEvent> events,
        DateTimeOffset fallbackNowUtc)
    {
        var ordered = events
            .Where(e => string.Equals(e.WordId, wordId, StringComparison.Ordinal) && e.Skill == skill)
            .GroupBy(e => e.EventId, StringComparer.Ordinal)
            .Select(g => g.First())
            .OrderBy(e => e.OccurredAtUtc.ToUniversalTime())
            .ThenBy(e => e.EventId, StringComparer.Ordinal)
            .ToList();

        var state = FsrsCardState.CreateNew(wordId, skill, fallbackNowUtc.ToUniversalTime());
        foreach (var ev in ordered)
        {
            state = Schedule(state, ev.Rating, ev.OccurredAtUtc);
        }
        return state;
    }

    public static double ForgettingCurve(double elapsedDays, double stability) =>
        Math.Pow(1.0 + Factor * elapsedDays / Math.Max(0.1, stability), Decay);

    private static double InitStability(int rating, double[] w) =>
        Math.Max(0.1, w[rating - 1]);

    private static double InitDifficulty(int rating, double[] w) =>
        Math.Clamp(w[4] - Math.Exp(w[5] * (rating - 1)) + 1.0, 1.0, 10.0);

    private static double NextDifficulty(double d, int rating, double[] w)
    {
        var delta = -w[6] * (rating - 3);
        var next = d + delta * (10.0 - d) / 9.0;
        var meanRev = w[7] * InitDifficulty(4, w) + (1.0 - w[7]) * next;
        return Math.Clamp(meanRev, 1.0, 10.0);
    }

    private static double NextRecallStability(double d, double s, double r, int rating, double[] w)
    {
        var hardPenalty = rating == (int)FsrsRating.Hard ? w[15] : 1.0;
        var easyBonus = rating == (int)FsrsRating.Easy ? w[16] : 1.0;
        var factor = Math.Exp(w[8]) *
                     (11.0 - d) *
                     Math.Pow(s, -w[9]) *
                     (Math.Exp((1.0 - r) * w[10]) - 1.0) *
                     hardPenalty *
                     easyBonus;
        return Math.Max(0.1, s * (1.0 + factor));
    }

    private static double NextForgetStability(double d, double s, double r, double[] w) =>
        Math.Max(
            0.1,
            w[11] *
            Math.Pow(d, -w[12]) *
            (Math.Pow(s + 1.0, w[13]) - 1.0) *
            Math.Exp((1.0 - r) * w[14]));

    private static int NextInterval(double stability, double requestRetention)
    {
        var raw = stability / Factor * (Math.Pow(requestRetention, 1.0 / Decay) - 1.0);
        return Math.Clamp((int)Math.Round(raw, MidpointRounding.AwayFromZero), 1, MaximumIntervalDays);
    }
}
