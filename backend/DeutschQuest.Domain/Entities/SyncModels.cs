using System.Text.Json;
using System.Text.Json.Serialization;

namespace DeutschQuest.Domain.Entities;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum SyncOperationType
{
    Upsert,
    Delete
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum SyncResultStatus
{
    Applied,
    DuplicateReplay,
    Conflict,
    TombstoneRejected,
    StaleEpoch
}

public sealed record SyncOperation
{
    public required string OperationId { get; init; }
    public required string DeviceId { get; init; }
    public required string EntityType { get; init; } // e.g. "settings"
    public required string EntityId { get; init; }   // e.g. "main"
    public required SyncOperationType OperationType { get; init; }
    public required long BaseRevision { get; init; }
    public required int SchemaVersion { get; init; }
    public required int Epoch { get; init; }
    public JsonElement? Payload { get; init; }
    public required DateTimeOffset ClientTimestampUtc { get; init; }
}

public sealed record OperationReceipt
{
    public required string OperationId { get; init; }
    public required string DeviceId { get; init; }
    public required string EntityType { get; init; }
    public required string EntityId { get; init; }
    public required SyncResultStatus Status { get; init; }
    public required long AppliedRevision { get; init; }
    public required int Epoch { get; init; }
    public required DateTimeOffset ProcessedAtUtc { get; init; }
    public string? ChangeId { get; init; }
}

public sealed record SyncChange
{
    public required string ChangeId { get; init; }
    public required string EntityType { get; init; }
    public required string EntityId { get; init; }
    public required long Revision { get; init; }
    public required bool Deleted { get; init; }
    public required int Epoch { get; init; }
    public required string OperationId { get; init; }
    public required DateTimeOffset UpdatedAtUtc { get; init; }
    public JsonElement? Snapshot { get; init; }
}

public sealed record DeviceWatermark
{
    public required string DeviceId { get; init; }
    public required int LastAckEpoch { get; init; }
    public string? LastAckCursor { get; init; }
    public DateTimeOffset? OldestPendingEventUtc { get; init; }
    public required DateTimeOffset LastSeenAtUtc { get; init; }
    public bool Retired { get; init; }
}

public sealed record RetentionEpochState
{
    public int CurrentEpoch { get; init; } = 1;
    public int MinAcceptedEpoch { get; init; } = 1;
    public DateTimeOffset UpdatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public string? LastCheckpointId { get; init; }
    public DateTimeOffset? LastCompactionAtUtc { get; init; }
}

public sealed record SyncPushRequest
{
    public required string DeviceId { get; init; }
    public required int Epoch { get; init; }
    public DateTimeOffset? OldestPendingEventUtc { get; init; }
    public required List<SyncOperation> Operations { get; init; }
}

public sealed record SyncConflictDetail
{
    public required long ServerRevision { get; init; }
    public required bool ServerDeleted { get; init; }
    public JsonElement? ServerSnapshot { get; init; }
    public required string Reason { get; init; }
}

public sealed record SyncPushItemResult
{
    public required string OperationId { get; init; }
    public required SyncResultStatus Status { get; init; }
    public required long Revision { get; init; }
    public string? ChangeId { get; init; }
    public SyncConflictDetail? Conflict { get; init; }
}

public sealed record SyncPushResponse
{
    public required int CurrentEpoch { get; init; }
    public required int MinAcceptedEpoch { get; init; }
    public required DateTimeOffset ServerTimeUtc { get; init; }
    public required List<SyncPushItemResult> Results { get; init; }
}

public sealed record SyncPullResponse
{
    public required int CurrentEpoch { get; init; }
    public required int MinAcceptedEpoch { get; init; }
    public required DateTimeOffset ServerTimeUtc { get; init; }
    public required List<SyncChange> Changes { get; init; }
    public string? NextCursor { get; init; }
    public required bool HasMore { get; init; }
}

public sealed record SyncCheckpointResponse
{
    public required string CheckpointId { get; init; }
    public required int CurrentEpoch { get; init; }
    public required int MinAcceptedEpoch { get; init; }
    public required DateTimeOffset ServerTimeUtc { get; init; }
    public required int Page { get; init; }
    public required int PageSize { get; init; }
    public required bool HasMore { get; init; }
    public required List<SyncChange> Entities { get; init; }
    public string? LatestCursor { get; init; }
}
