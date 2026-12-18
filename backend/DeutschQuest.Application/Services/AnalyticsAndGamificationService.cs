using System.Text.Json;
using System.Text.Json.Serialization;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Domain.Analytics;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Learning;
using DeutschQuest.Domain.Security;

namespace DeutschQuest.Application.Services;

public sealed record BuyShopItemRequest(string ItemId);
public sealed record EquipOutfitRequest(string OutfitId);

public sealed class AnalyticsAndGamificationService(
    IUserDataStore store,
    LearningApplicationService learningService,
    ContentApplicationService contentService,
    IClock clock)
{
    private const string GamificationEntityType = "gamificationProfile";
    private const string GamificationEntityId = "main";
    private static readonly JsonSerializerOptions ReadOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public async Task<AnalyticsOverviewResponse> GetOverviewAsync(
        string uid,
        RecommendationWeights? weights,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var events = await LoadLearningEventsAsync(uid, ct);
        var cards = await learningService.ListCardsAsync(uid, ct);
        var curr = await contentService.GetCurriculumAsync(uid, ct);

        var mastery = LearningAnalyticsEngine.ComputeSkillMastery(events, now);
        var weaknesses = LearningAnalyticsEngine.DetectWeaknesses(events);
        var dueCount = cards.Count(c => c.DueAtUtc <= now);
        var appliedWeights = (weights ?? new RecommendationWeights()).Normalize();
        var plan = LearningAnalyticsEngine.BuildDailyPlan(
            mastery,
            weaknesses,
            dueCount,
            curr.ActiveState.ActiveKapitelId,
            appliedWeights);

        var isColdStart = mastery.All(m => m.SampleCount < LearningAnalyticsEngine.MinSamplesForMastery);
        return new AnalyticsOverviewResponse(mastery, weaknesses, appliedWeights, isColdStart, plan);
    }

    public async Task<GamificationProfileRecord> GetGamificationProfileAsync(string uid, CancellationToken ct)
    {
        var (existing, _) = await LoadGamificationAsync(uid, ct);
        return existing ?? GamificationLedger.CreateInitial(clock.UtcNow);
    }

    public async Task<(bool Ok, string? Error, GamificationProfileRecord Profile)> BuyShopItemAsync(
        AuthenticatedPrincipal principal,
        string itemId,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var (existing, rev) = await LoadGamificationAsync(principal.Uid, ct);
        var current = existing ?? GamificationLedger.CreateInitial(now);

        var (ok, err, updated) = GamificationLedger.BuyShopItem(current, itemId, now);
        if (!ok) return (false, err, current);

        await SaveGamificationAsync(principal.Uid, updated, rev, now, ct);
        return (true, null, updated);
    }

    public async Task<GamificationProfileRecord> EquipOutfitAsync(
        AuthenticatedPrincipal principal,
        string outfitId,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var (existing, rev) = await LoadGamificationAsync(principal.Uid, ct);
        var current = existing ?? GamificationLedger.CreateInitial(now);

        if (!current.OwnedItemIds.Contains(outfitId, StringComparer.Ordinal))
            throw new ArgumentException($"Bạn chưa sở hữu trang phục '{outfitId}'.");

        var updated = current with { EquippedOutfitId = outfitId, UpdatedAtUtc = now };
        await SaveGamificationAsync(principal.Uid, updated, rev, now, ct);
        return updated;
    }

    private async Task SaveGamificationAsync(string uid, GamificationProfileRecord record, long baseRev, DateTimeOffset now, CancellationToken ct)
    {
        var retention = await store.GetRetentionStateAsync(uid, ct);
        var op = new SyncOperation
        {
            OperationId = $"gam-{Guid.NewGuid():N}",
            DeviceId = "server-api",
            EntityType = GamificationEntityType,
            EntityId = GamificationEntityId,
            OperationType = SyncOperationType.Upsert,
            BaseRevision = baseRev,
            SchemaVersion = 1,
            Epoch = retention.CurrentEpoch,
            Payload = JsonSerializer.SerializeToElement(record, CanonicalHasher.CanonicalOptions),
            ClientTimestampUtc = now
        };
        await store.ApplySyncOperationAtomicAsync(uid, op, ct);
    }

    private async Task<(GamificationProfileRecord? Value, long Revision)> LoadGamificationAsync(string uid, CancellationToken ct)
    {
        GamificationProfileRecord? latest = null;
        long latestRev = 0;
        string? cursor = null;
        int pages = 0;

        while (pages < 20)
        {
            pages++;
            var pulled = await store.PullChangesAsync(uid, cursor, 100, ct);
            foreach (var ch in pulled.Changes)
            {
                if (!string.Equals(ch.EntityType, GamificationEntityType, StringComparison.OrdinalIgnoreCase)) continue;
                if (ch.Deleted || !ch.Snapshot.HasValue) continue;
                var parsed = JsonSerializer.Deserialize<GamificationProfileRecord>(ch.Snapshot.Value.GetRawText(), ReadOpts);
                if (parsed is not null && ch.Revision >= latestRev)
                {
                    latest = parsed;
                    latestRev = ch.Revision;
                }
            }
            if (!pulled.HasMore || string.IsNullOrWhiteSpace(pulled.NextCursor)) break;
            cursor = pulled.NextCursor;
        }
        return (latest, latestRev);
    }

    private async Task<List<LearningEvent>> LoadLearningEventsAsync(string uid, CancellationToken ct)
    {
        var list = new List<LearningEvent>();
        string? cursor = null;
        int pages = 0;
        while (pages < 20)
        {
            pages++;
            var pulled = await store.PullChangesAsync(uid, cursor, 100, ct);
            foreach (var ch in pulled.Changes)
            {
                if (!string.Equals(ch.EntityType, "learningevent", StringComparison.OrdinalIgnoreCase)) continue;
                if (ch.Deleted || !ch.Snapshot.HasValue) continue;
                var ev = JsonSerializer.Deserialize<LearningEvent>(ch.Snapshot.Value.GetRawText(), ReadOpts);
                if (ev is not null) list.Add(ev);
            }
            if (!pulled.HasMore || string.IsNullOrWhiteSpace(pulled.NextCursor)) break;
            cursor = pulled.NextCursor;
        }
        return list;
    }
}
