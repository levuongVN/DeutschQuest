using System.Collections.Concurrent;
using System.Text.Json;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Exceptions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Security;

namespace DeutschQuest.Infrastructure.Persistence;

/// <summary>
/// Deterministic UID-isolated in-memory store strictly for unit tests (never enabled in Production).
/// Mirrors exact FirestoreUserDataStore transactional invariants: receipts, revisions, tombstones, epochs, watermarks.
/// </summary>
public sealed class InMemoryUserDataStore(IClock clock) : IUserDataStore
{
    private sealed class UserBucket
    {
        public readonly object SyncRoot = new();
        public UserSettings? Settings;
        public readonly Dictionary<string, (long Revision, bool Deleted, string? Json)> Entities = new(StringComparer.Ordinal);
        public readonly Dictionary<string, OperationReceipt> Receipts = new(StringComparer.Ordinal);
        public readonly List<SyncChange> Changes = [];
        public readonly Dictionary<string, DeviceWatermark> Devices = new(StringComparer.Ordinal);
        public RetentionEpochState Retention = new() { CurrentEpoch = 1, MinAcceptedEpoch = 1, UpdatedAtUtc = DateTimeOffset.UtcNow };
    }

    private readonly ConcurrentDictionary<string, UserBucket> _buckets = new(StringComparer.Ordinal);

    private UserBucket Bucket(string uid) => _buckets.GetOrAdd(uid, _ => new UserBucket());

    public Task<UserSettings?> GetSettingsAsync(string uid, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            return Task.FromResult(b.Settings);
        }
    }

    public Task<UserSettings> UpsertSettingsWithSyncAsync(
        string uid,
        UserSettings incoming,
        long? expectedBaseRevision,
        string? operationId,
        string deviceId,
        CancellationToken ct)
    {
        var b = Bucket(uid);
        var now = clock.UtcNow;
        var opId = string.IsNullOrWhiteSpace(operationId) ? $"direct-{Guid.NewGuid():N}" : operationId;

        lock (b.SyncRoot)
        {
            if (b.Receipts.ContainsKey(opId) && b.Settings is not null)
            {
                return Task.FromResult(b.Settings);
            }

            var currentRev = b.Settings?.Revision ?? 0;
            if (expectedBaseRevision.HasValue && expectedBaseRevision.Value != currentRev)
            {
                throw new SyncConflictException(
                    $"Xung đột phiên bản settings: baseRevision={expectedBaseRevision.Value}, serverRevision={currentRev}.",
                    new SyncConflictDetail
                    {
                        ServerRevision = currentRev,
                        ServerDeleted = b.Settings?.Deleted ?? false,
                        ServerSnapshot = b.Settings is null ? null : JsonSerializer.SerializeToElement(b.Settings, CanonicalHasher.CanonicalOptions),
                        Reason = "STALE_BASE_REVISION"
                    });
            }

            var nextRev = currentRev + 1;
            var saved = incoming with
            {
                EntityId = "main",
                SchemaVersion = UserSettings.CurrentSchemaVersion,
                Revision = nextRev,
                Deleted = false,
                UpdatedAtUtc = now
            };
            var snapEl = JsonSerializer.SerializeToElement(saved, CanonicalHasher.CanonicalOptions);
            var changeId = $"{now.ToUnixTimeMilliseconds():D13}_{opId}";

            b.Settings = saved;
            b.Entities["settings__main"] = (nextRev, false, snapEl.GetRawText());
            b.Changes.Add(new SyncChange
            {
                ChangeId = changeId,
                EntityType = "settings",
                EntityId = "main",
                Revision = nextRev,
                Deleted = false,
                Epoch = b.Retention.CurrentEpoch,
                OperationId = opId,
                UpdatedAtUtc = now,
                Snapshot = snapEl
            });
            b.Receipts[opId] = new OperationReceipt
            {
                OperationId = opId,
                DeviceId = deviceId,
                EntityType = "settings",
                EntityId = "main",
                Status = SyncResultStatus.Applied,
                AppliedRevision = nextRev,
                Epoch = b.Retention.CurrentEpoch,
                ChangeId = changeId,
                ProcessedAtUtc = now
            };

            return Task.FromResult(saved);
        }
    }

    public Task<SyncPushItemResult> ApplySyncOperationAtomicAsync(string uid, SyncOperation op, CancellationToken ct)
    {
        var b = Bucket(uid);
        var now = clock.UtcNow;
        var key = $"{op.EntityType.ToLowerInvariant()}__{op.EntityId}";

        lock (b.SyncRoot)
        {
            if (b.Receipts.TryGetValue(op.OperationId, out var existingReceipt))
            {
                return Task.FromResult(new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.DuplicateReplay,
                    Revision = existingReceipt.AppliedRevision,
                    ChangeId = existingReceipt.ChangeId
                });
            }

            if (op.Epoch < b.Retention.MinAcceptedEpoch)
            {
                return Task.FromResult(new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.StaleEpoch,
                    Revision = op.BaseRevision
                });
            }

            b.Entities.TryGetValue(key, out var existing);
            var currentRev = existing.Revision;
            var currentDeleted = existing.Deleted;

            if (currentDeleted && op.OperationType == SyncOperationType.Upsert)
            {
                return Task.FromResult(new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.TombstoneRejected,
                    Revision = currentRev,
                    Conflict = new SyncConflictDetail
                    {
                        ServerRevision = currentRev,
                        ServerDeleted = true,
                        ServerSnapshot = ParseOrNull(existing.Json),
                        Reason = "ENTITY_DELETED_TOMBSTONE"
                    }
                });
            }

            if (op.BaseRevision != currentRev)
            {
                return Task.FromResult(new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.Conflict,
                    Revision = currentRev,
                    Conflict = new SyncConflictDetail
                    {
                        ServerRevision = currentRev,
                        ServerDeleted = currentDeleted,
                        ServerSnapshot = ParseOrNull(existing.Json),
                        Reason = "STALE_BASE_REVISION"
                    }
                });
            }

            var nextRev = currentRev + 1;
            var isDelete = op.OperationType == SyncOperationType.Delete;
            string? snapshotJson = null;

            if (!isDelete)
            {
                if (key == "settings__main")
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
                    b.Settings = savedSettings;
                    snapshotJson = JsonSerializer.Serialize(savedSettings, CanonicalHasher.CanonicalOptions);
                }
                else
                {
                    snapshotJson = op.Payload?.GetRawText() ?? "{}";
                }
            }
            else if (key == "settings__main" && b.Settings is not null)
            {
                b.Settings = b.Settings with { Revision = nextRev, Deleted = true, UpdatedAtUtc = now };
            }

            var changeId = $"{now.ToUnixTimeMilliseconds():D13}_{op.OperationId}";
            b.Entities[key] = (nextRev, isDelete, snapshotJson);
            b.Changes.Add(new SyncChange
            {
                ChangeId = changeId,
                EntityType = op.EntityType.ToLowerInvariant(),
                EntityId = op.EntityId,
                Revision = nextRev,
                Deleted = isDelete,
                Epoch = b.Retention.CurrentEpoch,
                OperationId = op.OperationId,
                UpdatedAtUtc = now,
                Snapshot = ParseOrNull(snapshotJson)
            });
            b.Receipts[op.OperationId] = new OperationReceipt
            {
                OperationId = op.OperationId,
                DeviceId = op.DeviceId,
                EntityType = op.EntityType.ToLowerInvariant(),
                EntityId = op.EntityId,
                Status = SyncResultStatus.Applied,
                AppliedRevision = nextRev,
                Epoch = b.Retention.CurrentEpoch,
                ChangeId = changeId,
                ProcessedAtUtc = now
            };

            return Task.FromResult(new SyncPushItemResult
            {
                OperationId = op.OperationId,
                Status = SyncResultStatus.Applied,
                Revision = nextRev,
                ChangeId = changeId
            });
        }
    }

    public Task<SyncPullResponse> PullChangesAsync(string uid, string? cursor, int limit, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            var ordered = b.Changes
                .OrderBy(c => c.UpdatedAtUtc)
                .ThenBy(c => c.ChangeId, StringComparer.Ordinal)
                .ToList();

            var startIdx = 0;
            if (!string.IsNullOrWhiteSpace(cursor))
            {
                var found = ordered.FindIndex(c => string.Equals(c.ChangeId, cursor, StringComparison.Ordinal));
                if (found < 0)
                {
                    throw new StaleEpochException(
                        "Cursor đồng bộ đã hết hạn hoặc không còn tồn tại; giữ nguyên outbox cục bộ và tải lại checkpoint.",
                        b.Retention.MinAcceptedEpoch - 1,
                        b.Retention.MinAcceptedEpoch,
                        b.Retention.CurrentEpoch);
                }
                startIdx = found + 1;
            }

            var slice = ordered.Skip(startIdx).Take(limit + 1).ToList();
            var hasMore = slice.Count > limit;
            var page = slice.Take(limit).ToList();

            return Task.FromResult(new SyncPullResponse
            {
                CurrentEpoch = b.Retention.CurrentEpoch,
                MinAcceptedEpoch = b.Retention.MinAcceptedEpoch,
                ServerTimeUtc = clock.UtcNow,
                Changes = page,
                NextCursor = page.Count > 0 ? page[^1].ChangeId : cursor,
                HasMore = hasMore
            });
        }
    }

    public Task<SyncCheckpointResponse> GetCheckpointAsync(string uid, int page, int pageSize, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            var entities = new List<SyncChange>();
            if (b.Settings is not null)
            {
                entities.Add(new SyncChange
                {
                    ChangeId = $"cp-settings-{b.Settings.Revision}",
                    EntityType = "settings",
                    EntityId = b.Settings.EntityId,
                    Revision = b.Settings.Revision,
                    Deleted = b.Settings.Deleted,
                    Epoch = b.Retention.CurrentEpoch,
                    OperationId = "checkpoint",
                    UpdatedAtUtc = b.Settings.UpdatedAtUtc,
                    Snapshot = JsonSerializer.SerializeToElement(b.Settings, CanonicalHasher.CanonicalOptions)
                });
            }

            var skip = (page - 1) * pageSize;
            var pageItems = entities.Skip(skip).Take(pageSize).ToList();
            var latestCursor = b.Changes
                .OrderBy(c => c.UpdatedAtUtc)
                .ThenBy(c => c.ChangeId, StringComparer.Ordinal)
                .LastOrDefault()?.ChangeId;

            return Task.FromResult(new SyncCheckpointResponse
            {
                CheckpointId = b.Retention.LastCheckpointId ?? $"cp-{b.Retention.CurrentEpoch}-{clock.UtcNow:yyyyMMdd}",
                CurrentEpoch = b.Retention.CurrentEpoch,
                MinAcceptedEpoch = b.Retention.MinAcceptedEpoch,
                ServerTimeUtc = clock.UtcNow,
                Page = page,
                PageSize = pageSize,
                HasMore = skip + pageSize < entities.Count,
                Entities = pageItems,
                LatestCursor = latestCursor
            });
        }
    }

    public Task<RetentionEpochState> GetRetentionStateAsync(string uid, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot) return Task.FromResult(b.Retention);
    }

    public Task<RetentionEpochState> AdvanceMinAcceptedEpochAsync(string uid, int newMinAcceptedEpoch, string checkpointId, CancellationToken ct)
    {
        var b = Bucket(uid);
        var now = clock.UtcNow;
        lock (b.SyncRoot)
        {
            b.Retention = new RetentionEpochState
            {
                CurrentEpoch = Math.Max(b.Retention.CurrentEpoch, newMinAcceptedEpoch),
                MinAcceptedEpoch = newMinAcceptedEpoch,
                UpdatedAtUtc = now,
                LastCheckpointId = checkpointId,
                LastCompactionAtUtc = now
            };
            return Task.FromResult(b.Retention);
        }
    }

    public Task UpsertDeviceWatermarkAsync(string uid, DeviceWatermark watermark, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            b.Devices[watermark.DeviceId] = watermark;
            return Task.CompletedTask;
        }
    }

    public Task<List<DeviceWatermark>> GetDevicesAsync(string uid, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            return Task.FromResult(b.Devices.Values.OrderBy(d => d.DeviceId, StringComparer.Ordinal).ToList());
        }
    }

    public Task<BackupRecordCounts> GetRecordCountsAsync(string uid, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            return Task.FromResult(new BackupRecordCounts
            {
                Settings = b.Settings is null ? 0 : 1,
                SyncChanges = b.Changes.Count,
                OperationReceipts = b.Receipts.Count,
                Devices = b.Devices.Count
            });
        }
    }

    public Task<OperationReceipt?> GetReceiptAsync(string uid, string operationId, CancellationToken ct)
    {
        var b = Bucket(uid);
        lock (b.SyncRoot)
        {
            b.Receipts.TryGetValue(operationId, out var r);
            return Task.FromResult(r);
        }
    }

    private static JsonElement? ParseOrNull(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.Clone();
    }
}
