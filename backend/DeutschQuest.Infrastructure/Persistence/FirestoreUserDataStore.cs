using System.Text.Json;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Exceptions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Security;
using DeutschQuest.Infrastructure.Options;
using Google.Api.Gax;
using Google.Cloud.Firestore;
using Microsoft.Extensions.Options;
using AppClock = DeutschQuest.Application.Abstractions.IClock;

namespace DeutschQuest.Infrastructure.Persistence;

/// <summary>
/// Cloud Firestore transactional user data store (API-only; all paths strictly derived from verified principal UID).
/// Connects to FIRESTORE_EMULATOR_HOST in Development/Testing when AllowEmulator=true, or real Firestore Spark in Production.
/// </summary>
public sealed class FirestoreUserDataStore : IUserDataStore
{
    private readonly FirestoreDb _db;
    private readonly AppClock _clock;

    public FirestoreUserDataStore(IOptions<FirebaseOptions> options, AppClock clock)
    {
        _clock = clock;
        var opts = options.Value;
        var builder = new FirestoreDbBuilder
        {
            ProjectId = opts.ProjectId,
            EmulatorDetection = opts.AllowEmulator
                ? EmulatorDetection.EmulatorOnly
                : EmulatorDetection.ProductionOnly
        };
        _db = builder.Build();
    }

    private DocumentReference UserRoot(string uid)
    {
        if (string.IsNullOrWhiteSpace(uid) || uid.Contains('/'))
        {
            throw new ArgumentException("UID không hợp lệ.", nameof(uid));
        }
        return _db.Collection("users").Document(uid);
    }

    private DocumentReference SettingsDoc(string uid) => UserRoot(uid).Collection("settings").Document("main");
    private DocumentReference EntityDoc(string uid, string entityType, string entityId) =>
        string.Equals(entityType, "settings", StringComparison.OrdinalIgnoreCase) && entityId == "main"
            ? SettingsDoc(uid)
            : UserRoot(uid).Collection("entities").Document($"{entityType.ToLowerInvariant()}__{entityId}");
    private DocumentReference ReceiptDoc(string uid, string operationId) =>
        UserRoot(uid).Collection("operationReceipts").Document(operationId);
    private CollectionReference ChangesCol(string uid) => UserRoot(uid).Collection("syncChanges");
    private CollectionReference DevicesCol(string uid) => UserRoot(uid).Collection("devices");
    private DocumentReference RetentionDoc(string uid) => UserRoot(uid).Collection("meta").Document("retention");

    public async Task<UserSettings?> GetSettingsAsync(string uid, CancellationToken ct)
    {
        var snap = await SettingsDoc(uid).GetSnapshotAsync(ct);
        if (!snap.Exists) return null;
        return ReadSettingsFromDoc(snap);
    }

    public async Task<UserSettings> UpsertSettingsWithSyncAsync(
        string uid,
        UserSettings incoming,
        long? expectedBaseRevision,
        string? operationId,
        string deviceId,
        CancellationToken ct)
    {
        var now = _clock.UtcNow;
        var opId = string.IsNullOrWhiteSpace(operationId) ? $"direct-{Guid.NewGuid():N}" : operationId;

        return await _db.RunTransactionAsync(async tx =>
        {
            var receiptRef = ReceiptDoc(uid, opId);
            var existingReceipt = await tx.GetSnapshotAsync(receiptRef, ct);
            var settingsRef = SettingsDoc(uid);
            var currentSnap = await tx.GetSnapshotAsync(settingsRef, ct);

            if (existingReceipt.Exists && currentSnap.Exists)
            {
                return ReadSettingsFromDoc(currentSnap);
            }

            var current = currentSnap.Exists ? ReadSettingsFromDoc(currentSnap) : null;
            var currentRev = current?.Revision ?? 0;

            if (expectedBaseRevision.HasValue && expectedBaseRevision.Value != currentRev)
            {
                throw new SyncConflictException(
                    $"Xung đột phiên bản settings: baseRevision={expectedBaseRevision.Value}, serverRevision={currentRev}.",
                    new SyncConflictDetail
                    {
                        ServerRevision = currentRev,
                        ServerDeleted = current?.Deleted ?? false,
                        ServerSnapshot = current is null ? null : JsonSerializer.SerializeToElement(current, CanonicalHasher.CanonicalOptions),
                        Reason = "STALE_BASE_REVISION"
                    });
            }

            var retentionSnap = await tx.GetSnapshotAsync(RetentionDoc(uid), ct);
            var epoch = retentionSnap.Exists && retentionSnap.TryGetValue<int>("currentEpoch", out var ce) ? ce : 1;

            var nextRev = currentRev + 1;
            var saved = incoming with
            {
                EntityId = "main",
                SchemaVersion = UserSettings.CurrentSchemaVersion,
                Revision = nextRev,
                Deleted = false,
                UpdatedAtUtc = now
            };

            var changeId = BuildChangeId(now, opId);
            var payloadJson = JsonSerializer.Serialize(saved, CanonicalHasher.CanonicalOptions);

            tx.Set(settingsRef, new Dictionary<string, object>
            {
                ["entityId"] = saved.EntityId,
                ["schemaVersion"] = saved.SchemaVersion,
                ["revision"] = saved.Revision,
                ["deleted"] = false,
                ["updatedAtUtc"] = now.ToString("O"),
                ["payloadJson"] = payloadJson
            });

            tx.Set(ChangesCol(uid).Document(changeId), new Dictionary<string, object>
            {
                ["changeId"] = changeId,
                ["entityType"] = "settings",
                ["entityId"] = "main",
                ["revision"] = nextRev,
                ["deleted"] = false,
                ["epoch"] = epoch,
                ["operationId"] = opId,
                ["updatedAt"] = Timestamp.FromDateTimeOffset(now),
                ["updatedAtUtc"] = now.ToString("O"),
                ["snapshotJson"] = payloadJson
            });

            tx.Set(receiptRef, new Dictionary<string, object>
            {
                ["operationId"] = opId,
                ["deviceId"] = deviceId,
                ["entityType"] = "settings",
                ["entityId"] = "main",
                ["status"] = SyncResultStatus.Applied.ToString(),
                ["appliedRevision"] = nextRev,
                ["epoch"] = epoch,
                ["changeId"] = changeId,
                ["createdAt"] = Timestamp.FromDateTimeOffset(now),
                ["processedAtUtc"] = now.ToString("O")
            });

            return saved;
        }, cancellationToken: ct);
    }

    public async Task<SyncPushItemResult> ApplySyncOperationAtomicAsync(
        string uid,
        SyncOperation op,
        CancellationToken ct)
    {
        var now = _clock.UtcNow;

        return await _db.RunTransactionAsync(async tx =>
        {
            var receiptRef = ReceiptDoc(uid, op.OperationId);
            var receiptSnap = await tx.GetSnapshotAsync(receiptRef, ct);
            if (receiptSnap.Exists)
            {
                var prevRev = receiptSnap.GetValue<long>("appliedRevision");
                var prevChange = receiptSnap.TryGetValue<string>("changeId", out var cid) ? cid : null;
                return new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.DuplicateReplay,
                    Revision = prevRev,
                    ChangeId = prevChange
                };
            }

            var retentionSnap = await tx.GetSnapshotAsync(RetentionDoc(uid), ct);
            var minEpoch = retentionSnap.Exists && retentionSnap.TryGetValue<int>("minAcceptedEpoch", out var me) ? me : 1;
            var curEpoch = retentionSnap.Exists && retentionSnap.TryGetValue<int>("currentEpoch", out var ce) ? ce : 1;

            if (op.Epoch < minEpoch)
            {
                return new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.StaleEpoch,
                    Revision = op.BaseRevision
                };
            }

            var entityRef = EntityDoc(uid, op.EntityType, op.EntityId);
            var entitySnap = await tx.GetSnapshotAsync(entityRef, ct);
            long currentRev = entitySnap.Exists && entitySnap.TryGetValue<long>("revision", out var r) ? r : 0;
            bool currentDeleted = entitySnap.Exists && entitySnap.TryGetValue<bool>("deleted", out var d) && d;
            string? currentJson = entitySnap.Exists && entitySnap.TryGetValue<string>("payloadJson", out var pj) ? pj : null;

            // Tombstone protection: never resurrect a deleted entity ID via Upsert
            if (currentDeleted && op.OperationType == SyncOperationType.Upsert)
            {
                return new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.TombstoneRejected,
                    Revision = currentRev,
                    Conflict = new SyncConflictDetail
                    {
                        ServerRevision = currentRev,
                        ServerDeleted = true,
                        ServerSnapshot = ParseJsonOrNull(currentJson),
                        Reason = "ENTITY_DELETED_TOMBSTONE"
                    }
                };
            }

            // Revision conflict detection
            if (op.BaseRevision != currentRev)
            {
                return new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.Conflict,
                    Revision = currentRev,
                    Conflict = new SyncConflictDetail
                    {
                        ServerRevision = currentRev,
                        ServerDeleted = currentDeleted,
                        ServerSnapshot = ParseJsonOrNull(currentJson),
                        Reason = "STALE_BASE_REVISION"
                    }
                };
            }

            var nextRev = currentRev + 1;
            var isDelete = op.OperationType == SyncOperationType.Delete;
            string? snapshotJson = null;

            if (!isDelete)
            {
                if (string.Equals(op.EntityType, "settings", StringComparison.OrdinalIgnoreCase) && op.EntityId == "main")
                {
                    var deserialized = op.Payload.HasValue
                        ? JsonSerializer.Deserialize<UserSettings>(op.Payload.Value.GetRawText(), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
                        : new UserSettings();
                    var savedSettings = (deserialized ?? new UserSettings()) with
                    {
                        EntityId = "main",
                        SchemaVersion = UserSettings.CurrentSchemaVersion,
                        Revision = nextRev,
                        Deleted = false,
                        UpdatedAtUtc = now
                    };
                    snapshotJson = JsonSerializer.Serialize(savedSettings, CanonicalHasher.CanonicalOptions);
                }
                else
                {
                    snapshotJson = op.Payload?.GetRawText() ?? "{}";
                }
            }

            var changeId = BuildChangeId(now, op.OperationId);

            tx.Set(entityRef, new Dictionary<string, object>
            {
                ["entityType"] = op.EntityType.ToLowerInvariant(),
                ["entityId"] = op.EntityId,
                ["schemaVersion"] = op.SchemaVersion,
                ["revision"] = nextRev,
                ["deleted"] = isDelete,
                ["updatedAtUtc"] = now.ToString("O"),
                ["payloadJson"] = snapshotJson ?? ""
            });

            tx.Set(ChangesCol(uid).Document(changeId), new Dictionary<string, object>
            {
                ["changeId"] = changeId,
                ["entityType"] = op.EntityType.ToLowerInvariant(),
                ["entityId"] = op.EntityId,
                ["revision"] = nextRev,
                ["deleted"] = isDelete,
                ["epoch"] = curEpoch,
                ["operationId"] = op.OperationId,
                ["updatedAt"] = Timestamp.FromDateTimeOffset(now),
                ["updatedAtUtc"] = now.ToString("O"),
                ["snapshotJson"] = snapshotJson ?? ""
            });

            tx.Set(receiptRef, new Dictionary<string, object>
            {
                ["operationId"] = op.OperationId,
                ["deviceId"] = op.DeviceId,
                ["entityType"] = op.EntityType.ToLowerInvariant(),
                ["entityId"] = op.EntityId,
                ["status"] = SyncResultStatus.Applied.ToString(),
                ["appliedRevision"] = nextRev,
                ["epoch"] = curEpoch,
                ["changeId"] = changeId,
                ["createdAt"] = Timestamp.FromDateTimeOffset(now),
                ["processedAtUtc"] = now.ToString("O")
            });

            return new SyncPushItemResult
            {
                OperationId = op.OperationId,
                Status = SyncResultStatus.Applied,
                Revision = nextRev,
                ChangeId = changeId
            };
        }, cancellationToken: ct);
    }

    public async Task<SyncPullResponse> PullChangesAsync(string uid, string? cursor, int limit, CancellationToken ct)
    {
        var retention = await GetRetentionStateAsync(uid, ct);
        var query = ChangesCol(uid)
            .OrderBy("updatedAt")
            .OrderBy("changeId");

        if (!string.IsNullOrWhiteSpace(cursor))
        {
            var cursorSnap = await ChangesCol(uid).Document(cursor).GetSnapshotAsync(ct);
            if (!cursorSnap.Exists)
            {
                throw new StaleEpochException(
                    "Cursor đồng bộ đã hết hạn hoặc không còn tồn tại; giữ nguyên outbox cục bộ và tải lại checkpoint.",
                    retention.MinAcceptedEpoch - 1,
                    retention.MinAcceptedEpoch,
                    retention.CurrentEpoch);
            }
            query = query.StartAfter(cursorSnap);
        }

        var snapshot = await query.Limit(limit + 1).GetSnapshotAsync(ct);
        var hasMore = snapshot.Documents.Count > limit;
        var docs = snapshot.Documents.Take(limit).ToList();

        var changes = docs.Select(ReadChangeFromDoc).ToList();
        var nextCursor = changes.Count > 0 ? changes[^1].ChangeId : cursor;

        return new SyncPullResponse
        {
            CurrentEpoch = retention.CurrentEpoch,
            MinAcceptedEpoch = retention.MinAcceptedEpoch,
            ServerTimeUtc = _clock.UtcNow,
            Changes = changes,
            NextCursor = nextCursor,
            HasMore = hasMore
        };
    }

    public async Task<SyncCheckpointResponse> GetCheckpointAsync(string uid, int page, int pageSize, CancellationToken ct)
    {
        var retention = await GetRetentionStateAsync(uid, ct);
        var entities = new List<SyncChange>();

        var settings = await GetSettingsAsync(uid, ct);
        if (settings is not null)
        {
            entities.Add(new SyncChange
            {
                ChangeId = $"cp-settings-{settings.Revision}",
                EntityType = "settings",
                EntityId = settings.EntityId,
                Revision = settings.Revision,
                Deleted = settings.Deleted,
                Epoch = retention.CurrentEpoch,
                OperationId = "checkpoint",
                UpdatedAtUtc = settings.UpdatedAtUtc,
                Snapshot = JsonSerializer.SerializeToElement(settings, CanonicalHasher.CanonicalOptions)
            });
        }

        var skip = (page - 1) * pageSize;
        var pageItems = entities.Skip(skip).Take(pageSize).ToList();
        var hasMore = skip + pageSize < entities.Count;

        var latestSnap = await ChangesCol(uid)
            .OrderByDescending("updatedAt")
            .OrderByDescending("changeId")
            .Limit(1)
            .GetSnapshotAsync(ct);
        var latestCursor = latestSnap.Documents.FirstOrDefault()?.GetValue<string>("changeId");

        return new SyncCheckpointResponse
        {
            CheckpointId = retention.LastCheckpointId ?? $"cp-{retention.CurrentEpoch}-{_clock.UtcNow:yyyyMMdd}",
            CurrentEpoch = retention.CurrentEpoch,
            MinAcceptedEpoch = retention.MinAcceptedEpoch,
            ServerTimeUtc = _clock.UtcNow,
            Page = page,
            PageSize = pageSize,
            HasMore = hasMore,
            Entities = pageItems,
            LatestCursor = latestCursor
        };
    }

    public async Task<RetentionEpochState> GetRetentionStateAsync(string uid, CancellationToken ct)
    {
        var snap = await RetentionDoc(uid).GetSnapshotAsync(ct);
        if (!snap.Exists)
        {
            return new RetentionEpochState { CurrentEpoch = 1, MinAcceptedEpoch = 1, UpdatedAtUtc = _clock.UtcNow };
        }
        return new RetentionEpochState
        {
            CurrentEpoch = snap.TryGetValue<int>("currentEpoch", out var ce) ? ce : 1,
            MinAcceptedEpoch = snap.TryGetValue<int>("minAcceptedEpoch", out var me) ? me : 1,
            UpdatedAtUtc = snap.TryGetValue<string>("updatedAtUtc", out var u) && DateTimeOffset.TryParse(u, out var dto)
                ? dto
                : _clock.UtcNow,
            LastCheckpointId = snap.TryGetValue<string>("lastCheckpointId", out var cp) ? cp : null
        };
    }

    public async Task<RetentionEpochState> AdvanceMinAcceptedEpochAsync(
        string uid,
        int newMinAcceptedEpoch,
        string checkpointId,
        CancellationToken ct)
    {
        var now = _clock.UtcNow;
        var current = await GetRetentionStateAsync(uid, ct);
        var nextEpoch = Math.Max(current.CurrentEpoch, newMinAcceptedEpoch);
        var state = new RetentionEpochState
        {
            CurrentEpoch = nextEpoch,
            MinAcceptedEpoch = newMinAcceptedEpoch,
            UpdatedAtUtc = now,
            LastCheckpointId = checkpointId,
            LastCompactionAtUtc = now
        };

        await RetentionDoc(uid).SetAsync(new Dictionary<string, object>
        {
            ["currentEpoch"] = state.CurrentEpoch,
            ["minAcceptedEpoch"] = state.MinAcceptedEpoch,
            ["updatedAtUtc"] = now.ToString("O"),
            ["lastCheckpointId"] = checkpointId,
            ["lastCompactionAtUtc"] = now.ToString("O")
        }, cancellationToken: ct);

        return state;
    }

    public async Task UpsertDeviceWatermarkAsync(string uid, DeviceWatermark watermark, CancellationToken ct)
    {
        var data = new Dictionary<string, object>
        {
            ["deviceId"] = watermark.DeviceId,
            ["lastAckEpoch"] = watermark.LastAckEpoch,
            ["lastAckCursor"] = watermark.LastAckCursor ?? "",
            ["oldestPendingEventUtc"] = watermark.OldestPendingEventUtc?.ToString("O") ?? "",
            ["lastSeenAtUtc"] = watermark.LastSeenAtUtc.ToString("O"),
            ["retired"] = watermark.Retired
        };
        await DevicesCol(uid).Document(watermark.DeviceId).SetAsync(data, cancellationToken: ct);
    }

    public async Task<List<DeviceWatermark>> GetDevicesAsync(string uid, CancellationToken ct)
    {
        var snap = await DevicesCol(uid).GetSnapshotAsync(ct);
        var list = new List<DeviceWatermark>();
        foreach (var doc in snap.Documents)
        {
            var oldestStr = doc.TryGetValue<string>("oldestPendingEventUtc", out var op) ? op : "";
            var lastSeenStr = doc.TryGetValue<string>("lastSeenAtUtc", out var ls) ? ls : "";
            var cursorStr = doc.TryGetValue<string>("lastAckCursor", out var lc) ? lc : "";
            list.Add(new DeviceWatermark
            {
                DeviceId = doc.GetValue<string>("deviceId"),
                LastAckEpoch = doc.TryGetValue<int>("lastAckEpoch", out var ep) ? ep : 1,
                LastAckCursor = string.IsNullOrEmpty(cursorStr) ? null : cursorStr,
                OldestPendingEventUtc = DateTimeOffset.TryParse(oldestStr, out var oDto) ? oDto : null,
                LastSeenAtUtc = DateTimeOffset.TryParse(lastSeenStr, out var lsDto) ? lsDto : _clock.UtcNow,
                Retired = doc.TryGetValue<bool>("retired", out var ret) && ret
            });
        }
        return list.OrderBy(d => d.DeviceId, StringComparer.Ordinal).ToList();
    }

    public async Task<BackupRecordCounts> GetRecordCountsAsync(string uid, CancellationToken ct)
    {
        var settingsSnap = await SettingsDoc(uid).GetSnapshotAsync(ct);
        var changesCountSnap = await ChangesCol(uid).Count().GetSnapshotAsync(ct);
        var receiptsCountSnap = await UserRoot(uid).Collection("operationReceipts").Count().GetSnapshotAsync(ct);
        var devicesCountSnap = await DevicesCol(uid).Count().GetSnapshotAsync(ct);

        return new BackupRecordCounts
        {
            Settings = settingsSnap.Exists ? 1 : 0,
            SyncChanges = (int)(changesCountSnap.Count ?? 0),
            OperationReceipts = (int)(receiptsCountSnap.Count ?? 0),
            Devices = (int)(devicesCountSnap.Count ?? 0)
        };
    }

    public async Task<OperationReceipt?> GetReceiptAsync(string uid, string operationId, CancellationToken ct)
    {
        var snap = await ReceiptDoc(uid, operationId).GetSnapshotAsync(ct);
        if (!snap.Exists) return null;
        return new OperationReceipt
        {
            OperationId = snap.GetValue<string>("operationId"),
            DeviceId = snap.GetValue<string>("deviceId"),
            EntityType = snap.GetValue<string>("entityType"),
            EntityId = snap.GetValue<string>("entityId"),
            Status = Enum.Parse<SyncResultStatus>(snap.GetValue<string>("status")),
            AppliedRevision = snap.GetValue<long>("appliedRevision"),
            Epoch = snap.GetValue<int>("epoch"),
            ChangeId = snap.TryGetValue<string>("changeId", out var cid) ? cid : null,
            ProcessedAtUtc = DateTimeOffset.Parse(snap.GetValue<string>("processedAtUtc"))
        };
    }

    private static string BuildChangeId(DateTimeOffset now, string operationId) =>
        $"{now.ToUnixTimeMilliseconds():D13}_{operationId}";

    private static UserSettings ReadSettingsFromDoc(DocumentSnapshot snap)
    {
        var json = snap.GetValue<string>("payloadJson");
        return JsonSerializer.Deserialize<UserSettings>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? new UserSettings();
    }

    private static SyncChange ReadChangeFromDoc(DocumentSnapshot doc)
    {
        var snapJson = doc.TryGetValue<string>("snapshotJson", out var sj) ? sj : null;
        return new SyncChange
        {
            ChangeId = doc.GetValue<string>("changeId"),
            EntityType = doc.GetValue<string>("entityType"),
            EntityId = doc.GetValue<string>("entityId"),
            Revision = doc.GetValue<long>("revision"),
            Deleted = doc.TryGetValue<bool>("deleted", out var del) && del,
            Epoch = doc.TryGetValue<int>("epoch", out var ep) ? ep : 1,
            OperationId = doc.GetValue<string>("operationId"),
            UpdatedAtUtc = DateTimeOffset.Parse(doc.GetValue<string>("updatedAtUtc")),
            Snapshot = ParseJsonOrNull(snapJson)
        };
    }

    private static JsonElement? ParseJsonOrNull(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.Clone();
    }
}
