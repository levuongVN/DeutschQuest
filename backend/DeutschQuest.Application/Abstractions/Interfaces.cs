using DeutschQuest.Domain.Entities;

namespace DeutschQuest.Application.Abstractions;

public interface IClock
{
    DateTimeOffset UtcNow { get; }
}

public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}

public interface IFirebaseTokenVerifier
{
    Task<AuthenticatedPrincipal> VerifyIdTokenAsync(string idToken, CancellationToken ct);
}

public interface IUserDataStore
{
    Task<UserSettings?> GetSettingsAsync(string uid, CancellationToken ct);

    Task<UserSettings> UpsertSettingsWithSyncAsync(
        string uid,
        UserSettings incoming,
        long? expectedBaseRevision,
        string? operationId,
        string deviceId,
        CancellationToken ct);

    Task<SyncPushItemResult> ApplySyncOperationAtomicAsync(
        string uid,
        SyncOperation operation,
        CancellationToken ct);

    Task<SyncPullResponse> PullChangesAsync(
        string uid,
        string? cursor,
        int limit,
        CancellationToken ct);

    Task<SyncCheckpointResponse> GetCheckpointAsync(
        string uid,
        int page,
        int pageSize,
        CancellationToken ct);

    Task<RetentionEpochState> GetRetentionStateAsync(string uid, CancellationToken ct);

    Task<RetentionEpochState> AdvanceMinAcceptedEpochAsync(
        string uid,
        int newMinAcceptedEpoch,
        string checkpointId,
        CancellationToken ct);

    Task UpsertDeviceWatermarkAsync(string uid, DeviceWatermark watermark, CancellationToken ct);

    Task<List<DeviceWatermark>> GetDevicesAsync(string uid, CancellationToken ct);

    Task<BackupRecordCounts> GetRecordCountsAsync(string uid, CancellationToken ct);

    Task<OperationReceipt?> GetReceiptAsync(string uid, string operationId, CancellationToken ct);
}
