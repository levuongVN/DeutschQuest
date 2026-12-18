namespace DeutschQuest.Domain.Entities;

public sealed record BackupRecordCounts
{
    public required int Settings { get; init; }
    public required int SyncChanges { get; init; }
    public required int OperationReceipts { get; init; }
    public required int Devices { get; init; }
}

public sealed record BackupPayload
{
    public UserSettings? Settings { get; init; }
    public List<DeviceWatermark> Devices { get; init; } = [];
    public RetentionEpochState Retention { get; init; } = new();
}

public sealed record BackupEnvelope
{
    public required string SchemaVersion { get; init; }
    public required string Uid { get; init; }
    public required DateTimeOffset ExportedAtUtc { get; init; }
    public required Dictionary<string, string> ContentVersions { get; init; }
    public required BackupRecordCounts RecordCounts { get; init; }
    public required BackupPayload Payload { get; init; }
    public required string Sha256Digest { get; init; }
}

public sealed record RestoreDiffItem
{
    public required string Field { get; init; }
    public required string CurrentValue { get; init; }
    public required string IncomingValue { get; init; }
    public required bool HasConflict { get; init; }
}

public sealed record RestorePreviewRequest
{
    public required BackupEnvelope Backup { get; init; }
    public string Mode { get; init; } = "merge"; // merge | replace
}

public sealed record RestorePreviewResponse
{
    public required bool Valid { get; init; }
    public required bool DryRun { get; init; }
    public required bool ChecksumValid { get; init; }
    public required bool UidMatchesPrincipal { get; init; }
    public required string Mode { get; init; }
    public required List<string> Errors { get; init; }
    public required List<RestoreDiffItem> Diffs { get; init; }
}

public sealed record RestoreExecuteRequest
{
    public required BackupEnvelope Backup { get; init; }
    public string Mode { get; init; } = "merge"; // merge | replace
    public required bool Confirmed { get; init; }
}

public sealed record RestoreExecuteResponse
{
    public required bool Restored { get; init; }
    public required string Mode { get; init; }
    public required long NewSettingsRevision { get; init; }
    public required int CurrentEpoch { get; init; }
    public required DateTimeOffset RestoredAtUtc { get; init; }
}

public sealed record RetentionStatusResponse
{
    public required int CurrentEpoch { get; init; }
    public required int MinAcceptedEpoch { get; init; }
    public required int CompactionCandidateDays { get; init; }
    public required bool SafeCompactionEligible { get; init; }
    public required string CompactionBlockReason { get; init; }
    public required int ReceiptCount { get; init; }
    public required int ChangeCount { get; init; }
    public required List<DeviceWatermark> Devices { get; init; }
}
