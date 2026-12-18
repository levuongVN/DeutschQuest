using System.Text.Json;
using System.Text.Json.Serialization;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Domain.Content;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Security;

namespace DeutschQuest.Application.Services;

public sealed record UpsertGrammarLessonRequest(
    string LessonId,
    string Title,
    string SubtitleVi,
    string Level,
    string TopicTag,
    string CaseTag,
    string Formula,
    string SummaryVi,
    string MarkdownBody,
    IReadOnlyList<string> TableHeaders,
    IReadOnlyList<IReadOnlyList<string>> TableRows,
    IReadOnlyList<GrammarExampleItem> Examples,
    IReadOnlyList<string> ExceptionsVi,
    string CommonMistakeVi,
    IReadOnlyList<GrammarExerciseItem> Exercises,
    IReadOnlyList<string> KapitelIds,
    string License,
    string SourceAttribution);

public sealed record TransitionGrammarStatusRequest(ContentReviewStatus TargetStatus);

public sealed record UpdateActiveCurriculumRequest(
    string EditionId,
    string VolumeId,
    string ActiveKapitelId,
    IReadOnlyList<string> LearnedKapitelIds,
    string MappingStatus);

public sealed record CurriculumOverviewResponse(
    IReadOnlyList<CurriculumEditionInfo> Catalog,
    UserCurriculumState ActiveState);

public sealed class ContentApplicationService(IUserDataStore store, IClock clock)
{
    private const string GrammarEntityType = "grammarLesson";
    private const string SnapshotEntityType = "grammarSnapshot";
    private const string CurriculumEntityType = "curriculumState";
    private const string CurriculumEntityId = "main";
    private static readonly JsonSerializerOptions ReadOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public async Task<IReadOnlyList<GrammarLessonRecord>> ListGrammarLessonsAsync(string uid, CancellationToken ct)
    {
        var map = await LoadLatestByEntityTypeAsync<GrammarLessonRecord>(uid, GrammarEntityType, ct);
        return map.Values
            .Select(x => x.Value)
            .OrderBy(x => x.Level, StringComparer.Ordinal)
            .ThenBy(x => x.Title, StringComparer.Ordinal)
            .ToList();
    }

    public async Task<IReadOnlyList<GrammarPublishedSnapshot>> ListPublishedSnapshotsAsync(string uid, CancellationToken ct)
    {
        var map = await LoadLatestByEntityTypeAsync<GrammarPublishedSnapshot>(uid, SnapshotEntityType, ct);
        return map.Values
            .Select(x => x.Value)
            .OrderBy(x => x.LessonId, StringComparer.Ordinal)
            .ThenBy(x => x.PublishedVersion)
            .ToList();
    }

    public async Task<GrammarLessonRecord> UpsertDraftAsync(
        AuthenticatedPrincipal principal,
        UpsertGrammarLessonRequest request,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var existingMap = await LoadLatestByEntityTypeAsync<GrammarLessonRecord>(principal.Uid, GrammarEntityType, ct);
        var hasExisting = existingMap.TryGetValue(request.LessonId.Trim(), out var existingEntry);

        var candidate = new GrammarLessonRecord(
            LessonId: request.LessonId.Trim(),
            Title: request.Title.Trim(),
            SubtitleVi: request.SubtitleVi.Trim(),
            Level: request.Level.Trim().ToUpperInvariant(),
            TopicTag: request.TopicTag.Trim(),
            CaseTag: request.CaseTag.Trim(),
            Formula: request.Formula.Trim(),
            SummaryVi: request.SummaryVi.Trim(),
            MarkdownBody: request.MarkdownBody ?? string.Empty,
            TableHeaders: request.TableHeaders ?? [],
            TableRows: request.TableRows ?? [],
            Examples: request.Examples ?? [],
            ExceptionsVi: request.ExceptionsVi ?? [],
            CommonMistakeVi: request.CommonMistakeVi ?? string.Empty,
            Exercises: request.Exercises ?? [],
            KapitelIds: request.KapitelIds ?? [],
            Status: ContentReviewStatus.Draft,
            Revision: 1,
            PublishedVersion: null,
            License: string.IsNullOrWhiteSpace(request.License) ? "Original-Personal" : request.License.Trim(),
            SourceAttribution: string.IsNullOrWhiteSpace(request.SourceAttribution) ? "Personal Author" : request.SourceAttribution.Trim(),
            UpdatedAtUtc: now);

        var validation = ContentWorkflowService.ValidateLesson(candidate);
        if (!validation.IsValid)
        {
            throw new ArgumentException($"Nội dung bài ngữ pháp không hợp lệ: {string.Join("; ", validation.Errors)}");
        }

        var nextRecord = hasExisting
            ? ContentWorkflowService.ApplyDraftEdit(existingEntry.Value, candidate, now)
            : candidate;

        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);
        var op = new SyncOperation
        {
            OperationId = $"grammar-upsert-{nextRecord.LessonId}-r{nextRecord.Revision}-{Guid.NewGuid():N}",
            DeviceId = "server-api",
            EntityId = nextRecord.LessonId,
            EntityType = GrammarEntityType,
            OperationType = SyncOperationType.Upsert,
            BaseRevision = hasExisting ? existingEntry.SyncRevision : 0,
            SchemaVersion = 1,
            Epoch = retention.CurrentEpoch,
            Payload = JsonSerializer.SerializeToElement(nextRecord, CanonicalHasher.CanonicalOptions),
            ClientTimestampUtc = now
        };

        await store.ApplySyncOperationAtomicAsync(principal.Uid, op, ct);
        return nextRecord;
    }

    public async Task<(GrammarLessonRecord Lesson, GrammarPublishedSnapshot? Snapshot)> TransitionStatusAsync(
        AuthenticatedPrincipal principal,
        string lessonId,
        ContentReviewStatus targetStatus,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var existingMap = await LoadLatestByEntityTypeAsync<GrammarLessonRecord>(principal.Uid, GrammarEntityType, ct);
        if (!existingMap.TryGetValue(lessonId, out var existingEntry))
        {
            throw new KeyNotFoundException($"Không tìm thấy bài ngữ pháp '{lessonId}'.");
        }

        var (updated, snapshot) = ContentWorkflowService.TransitionStatus(existingEntry.Value, targetStatus, now);
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);

        var lessonOp = new SyncOperation
        {
            OperationId = $"grammar-status-{updated.LessonId}-{targetStatus}-{Guid.NewGuid():N}",
            DeviceId = "server-api",
            EntityId = updated.LessonId,
            EntityType = GrammarEntityType,
            OperationType = SyncOperationType.Upsert,
            BaseRevision = existingEntry.SyncRevision,
            SchemaVersion = 1,
            Epoch = retention.CurrentEpoch,
            Payload = JsonSerializer.SerializeToElement(updated, CanonicalHasher.CanonicalOptions),
            ClientTimestampUtc = now
        };

        await store.ApplySyncOperationAtomicAsync(principal.Uid, lessonOp, ct);

        if (snapshot is not null)
        {
            var snapOp = new SyncOperation
            {
                OperationId = $"grammar-snap-{snapshot.SnapshotKey}-{Guid.NewGuid():N}",
                DeviceId = "server-api",
                EntityId = snapshot.SnapshotKey,
                EntityType = SnapshotEntityType,
                OperationType = SyncOperationType.Upsert,
                BaseRevision = 0,
                SchemaVersion = 1,
                Epoch = retention.CurrentEpoch,
                Payload = JsonSerializer.SerializeToElement(snapshot, CanonicalHasher.CanonicalOptions),
                ClientTimestampUtc = now
            };

            await store.ApplySyncOperationAtomicAsync(principal.Uid, snapOp, ct);
        }

        return (updated, snapshot);
    }

    public async Task<CurriculumOverviewResponse> GetCurriculumAsync(string uid, CancellationToken ct)
    {
        var map = await LoadLatestByEntityTypeAsync<UserCurriculumState>(uid, CurriculumEntityType, ct);
        var active = map.TryGetValue(CurriculumEntityId, out var entry)
            ? entry.Value
            : new UserCurriculumState(
                EditionId: "netzwerk-neu-hybride-allango",
                VolumeId: "a1-1",
                ActiveKapitelId: "a1-1-kapitel-1",
                LearnedKapitelIds: [],
                MappingStatus: "unverified",
                UpdatedAtUtc: clock.UtcNow);

        return new CurriculumOverviewResponse(ContentWorkflowService.GetOfficialCatalog(), active);
    }

    /// <summary>
    /// Switching textbook edition or active Kapitel updates ONLY CurriculumState,
    /// strictly preserving all historical learning events, FSRS cards, notes & attempts.
    /// </summary>
    public async Task<UserCurriculumState> UpdateActiveCurriculumAsync(
        AuthenticatedPrincipal principal,
        UpdateActiveCurriculumRequest request,
        CancellationToken ct)
    {
        var now = clock.UtcNow;
        var catalog = ContentWorkflowService.GetOfficialCatalog();
        var edition = catalog.FirstOrDefault(e => e.EditionId == request.EditionId)
            ?? throw new ArgumentException($"EditionId không tồn tại trong danh mục: '{request.EditionId}'.");

        if (!edition.Volumes.Any(v => v.VolumeId == request.VolumeId))
        {
            throw new ArgumentException($"VolumeId '{request.VolumeId}' không thuộc edition '{request.EditionId}'.");
        }

        var nextState = new UserCurriculumState(
            EditionId: request.EditionId,
            VolumeId: request.VolumeId,
            ActiveKapitelId: request.ActiveKapitelId.Trim(),
            LearnedKapitelIds: request.LearnedKapitelIds.Distinct(StringComparer.Ordinal).ToList(),
            MappingStatus: string.IsNullOrWhiteSpace(request.MappingStatus) ? edition.MappingStatus : request.MappingStatus,
            UpdatedAtUtc: now);

        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);
        var map = await LoadLatestByEntityTypeAsync<UserCurriculumState>(principal.Uid, CurriculumEntityType, ct);
        var baseRev = map.TryGetValue(CurriculumEntityId, out var prev) ? prev.SyncRevision : 0;

        var op = new SyncOperation
        {
            OperationId = $"curriculum-update-{Guid.NewGuid():N}",
            DeviceId = "server-api",
            EntityId = CurriculumEntityId,
            EntityType = CurriculumEntityType,
            OperationType = SyncOperationType.Upsert,
            BaseRevision = baseRev,
            SchemaVersion = 1,
            Epoch = retention.CurrentEpoch,
            Payload = JsonSerializer.SerializeToElement(nextState, CanonicalHasher.CanonicalOptions),
            ClientTimestampUtc = now
        };

        await store.ApplySyncOperationAtomicAsync(principal.Uid, op, ct);
        return nextState;
    }

    private async Task<Dictionary<string, (T Value, long SyncRevision)>> LoadLatestByEntityTypeAsync<T>(
        string uid,
        string entityType,
        CancellationToken ct) where T : class
    {
        var result = new Dictionary<string, (T Value, long SyncRevision)>(StringComparer.Ordinal);
        string? cursor = null;
        int pages = 0;

        while (pages < 20)
        {
            pages++;
            var pulled = await store.PullChangesAsync(uid, cursor, 100, ct);
            foreach (var ch in pulled.Changes)
            {
                if (!string.Equals(ch.EntityType, entityType, StringComparison.OrdinalIgnoreCase)) continue;
                if (ch.Deleted || !ch.Snapshot.HasValue)
                {
                    result.Remove(ch.EntityId);
                    continue;
                }

                var deserialized = JsonSerializer.Deserialize<T>(ch.Snapshot.Value.GetRawText(), ReadOpts);
                if (deserialized is not null &&
                    (!result.TryGetValue(ch.EntityId, out var existing) || ch.Revision >= existing.SyncRevision))
                {
                    result[ch.EntityId] = (deserialized, ch.Revision);
                }
            }

            if (!pulled.HasMore || string.IsNullOrWhiteSpace(pulled.NextCursor)) break;
            cursor = pulled.NextCursor;
        }

        return result;
    }
}
