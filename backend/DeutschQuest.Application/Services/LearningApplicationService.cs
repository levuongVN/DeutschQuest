using System.Text.Json;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Learning;
using DeutschQuest.Domain.Security;
using FluentValidation;

namespace DeutschQuest.Application.Services;

public sealed record RecordLearningEventRequest
{
    public required string EventId { get; init; }
    public required string DeviceId { get; init; }
    public required string WordId { get; init; }
    public required LearningSkill Skill { get; init; }
    public required ExerciseMode Mode { get; init; }
    public required FsrsRating Rating { get; init; }
    public required string Outcome { get; init; }
    public int HintsUsed { get; init; }
    public required DateTimeOffset OccurredAtUtc { get; init; }
    public string ContentVersion { get; init; } = "personal-v1";
    public string GenerationVersion { get; init; } = ExerciseGenerator.CurrentGenerationVersion;
    public string Reliability { get; init; } = "confirmed";
    public string? UserAnswer { get; init; }
    public string? ExpectedAnswer { get; init; }
}

public sealed record RecordLearningEventResponse
{
    public required string EventId { get; init; }
    public required string Status { get; init; } // "Applied" | "DuplicateReplay"
    public required FsrsCardState CardState { get; init; }
    public required DateTimeOffset ServerTimeUtc { get; init; }
}

public sealed record GenerateExercisesRequest
{
    public required ExerciseMode Mode { get; init; }
    public int Seed { get; init; } = 42;
    public int MaxCount { get; init; } = 10;
    public required List<StudyVocabItem> Items { get; init; }
}

public sealed class RecordLearningEventRequestValidator : AbstractValidator<RecordLearningEventRequest>
{
    public RecordLearningEventRequestValidator()
    {
        RuleFor(x => x.EventId).NotEmpty().MaximumLength(100);
        RuleFor(x => x.DeviceId).NotEmpty().MaximumLength(100);
        RuleFor(x => x.WordId).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Outcome).Must(o => o is "correct" or "incorrect" or "needs_review");
        RuleFor(x => x.HintsUsed).InclusiveBetween(0, 10);
        RuleFor(x => x.Reliability).Must(r => r is "confirmed" or "self_assessed");
    }
}

public sealed class LearningApplicationService(IUserDataStore store, IClock clock)
{
    private static readonly JsonSerializerOptions ReadOpts = new() { PropertyNameCaseInsensitive = true };

    public async Task<RecordLearningEventResponse> RecordEventAsync(
        AuthenticatedPrincipal principal,
        RecordLearningEventRequest request,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);
        var receiptOpId = $"le-{request.EventId}";

        // Check existing receipt first for strict idempotency (never double-count on retry!)
        var existingReceipt = await store.GetReceiptAsync(principal.Uid, receiptOpId, ct);
        var cardId = FsrsCardState.BuildCardId(request.WordId, request.Skill);

        if (existingReceipt is not null)
        {
            var existingCard = await LoadOrRecomputeCardAsync(principal.Uid, request.WordId, request.Skill, now, ct);
            return new RecordLearningEventResponse
            {
                EventId = request.EventId,
                Status = "DuplicateReplay",
                CardState = existingCard,
                ServerTimeUtc = now
            };
        }

        var learningEvent = new LearningEvent
        {
            EventId = request.EventId,
            DeviceId = request.DeviceId,
            WordId = request.WordId,
            Skill = request.Skill,
            Mode = request.Mode,
            Rating = request.Rating,
            Outcome = request.Outcome,
            HintsUsed = request.HintsUsed,
            OccurredAtUtc = request.OccurredAtUtc.ToUniversalTime(),
            ReceivedAtUtc = now,
            ContentVersion = request.ContentVersion,
            GenerationVersion = request.GenerationVersion,
            Reliability = request.Reliability,
            UserAnswer = request.UserAnswer,
            ExpectedAnswer = request.ExpectedAnswer
        };

        // Append-only learningEvent persisted atomically with receipt
        var eventOp = new SyncOperation
        {
            OperationId = receiptOpId,
            DeviceId = request.DeviceId,
            EntityType = "learningEvent",
            EntityId = request.EventId,
            OperationType = SyncOperationType.Upsert,
            BaseRevision = 0,
            SchemaVersion = 1,
            Epoch = retention.CurrentEpoch,
            Payload = JsonSerializer.SerializeToElement(learningEvent, CanonicalHasher.CanonicalOptions),
            ClientTimestampUtc = learningEvent.OccurredAtUtc
        };

        var eventRes = await store.ApplySyncOperationAtomicAsync(principal.Uid, eventOp, ct);

        // Recompute canonical FSRS card state across all events for (wordId, skill)
        var canonicalCard = await LoadOrRecomputeCardAsync(principal.Uid, request.WordId, request.Skill, now, ct);

        // Persist canonical reviewCard snapshot via atomic sync op
        var existingCards = await ListCardsAsync(principal.Uid, ct);
        var prevCard = existingCards.FirstOrDefault(c => string.Equals(c.CardId, cardId, StringComparison.Ordinal));
        var cardBaseRev = prevCard?.Revision ?? 0;

        var cardOp = new SyncOperation
        {
            OperationId = $"rc-{request.EventId}",
            DeviceId = request.DeviceId,
            EntityType = "reviewCard",
            EntityId = cardId,
            OperationType = SyncOperationType.Upsert,
            BaseRevision = cardBaseRev,
            SchemaVersion = 1,
            Epoch = retention.CurrentEpoch,
            Payload = JsonSerializer.SerializeToElement(canonicalCard with { Revision = cardBaseRev + 1 }, CanonicalHasher.CanonicalOptions),
            ClientTimestampUtc = now
        };

        await store.ApplySyncOperationAtomicAsync(principal.Uid, cardOp, ct);

        return new RecordLearningEventResponse
        {
            EventId = request.EventId,
            Status = eventRes.Status == SyncResultStatus.DuplicateReplay ? "DuplicateReplay" : "Applied",
            CardState = canonicalCard with { Revision = cardBaseRev + 1 },
            ServerTimeUtc = now
        };
    }

    public async Task<List<FsrsCardState>> ListCardsAsync(string uid, CancellationToken ct)
    {
        var allEvents = await LoadAllEventsAsync(uid, ct);
        var now = clock.UtcNow;

        return allEvents
            .GroupBy(e => (e.WordId, e.Skill))
            .Select(g => FsrsScheduler.ReplayCanonical(g.Key.WordId, g.Key.Skill, g, now))
            .OrderBy(c => c.DueAtUtc)
            .ThenBy(c => c.CardId, StringComparer.Ordinal)
            .ToList();
    }

    public List<GeneratedExercise> GenerateExercises(GenerateExercisesRequest request) =>
        ExerciseGenerator.GenerateSession(request.Items, request.Mode, request.Seed, Math.Clamp(request.MaxCount, 1, 50));

    private async Task<FsrsCardState> LoadOrRecomputeCardAsync(
        string uid,
        string wordId,
        LearningSkill skill,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var events = await LoadAllEventsAsync(uid, ct);
        return FsrsScheduler.ReplayCanonical(wordId, skill, events, now);
    }

    private async Task<List<LearningEvent>> LoadAllEventsAsync(string uid, CancellationToken ct)
    {
        var events = new List<LearningEvent>();
        string? cursor = null;
        int pages = 0;

        while (pages < 20)
        {
            pages++;
            var pulled = await store.PullChangesAsync(uid, cursor, 100, ct);
            foreach (var ch in pulled.Changes)
            {
                if (string.Equals(ch.EntityType, "learningevent", StringComparison.OrdinalIgnoreCase) &&
                    !ch.Deleted &&
                    ch.Snapshot.HasValue)
                {
                    var ev = JsonSerializer.Deserialize<LearningEvent>(ch.Snapshot.Value.GetRawText(), ReadOpts);
                    if (ev is not null) events.Add(ev);
                }
            }

            if (!pulled.HasMore || string.IsNullOrWhiteSpace(pulled.NextCursor)) break;
            cursor = pulled.NextCursor;
        }

        return events;
    }
}
