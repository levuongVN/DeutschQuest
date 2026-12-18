using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Contracts;
using DeutschQuest.Application.Exceptions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Domain.Security;

namespace DeutschQuest.Application.Services;

public sealed class ProfileSettingsService(IUserDataStore store, IClock clock)
{
    public async Task<UserProfileResponse> GetMeAsync(AuthenticatedPrincipal principal, CancellationToken ct)
    {
        var settings = await store.GetSettingsAsync(principal.Uid, ct) ?? CreateDefaultSettings(principal, clock.UtcNow);
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);

        return new UserProfileResponse
        {
            Uid = principal.Uid,
            Email = principal.Email,
            DisplayName = string.IsNullOrWhiteSpace(settings.DisplayName)
                ? (principal.DisplayName ?? principal.Email ?? "Học viên DeutschQuest")
                : settings.DisplayName,
            Settings = settings,
            CurrentEpoch = retention.CurrentEpoch,
            MinAcceptedEpoch = retention.MinAcceptedEpoch,
            ServerTimeUtc = clock.UtcNow
        };
    }

    public async Task<UserSettings> GetSettingsAsync(AuthenticatedPrincipal principal, CancellationToken ct)
    {
        return await store.GetSettingsAsync(principal.Uid, ct) ?? CreateDefaultSettings(principal, clock.UtcNow);
    }

    public async Task<UserSettings> UpdateSettingsAsync(
        AuthenticatedPrincipal principal,
        UpdateSettingsRequest request,
        CancellationToken ct)
    {
        var current = await store.GetSettingsAsync(principal.Uid, ct) ?? CreateDefaultSettings(principal, clock.UtcNow);
        var updated = current with
        {
            DisplayName = request.DisplayName?.Trim() ?? current.DisplayName,
            Theme = request.Theme.ToLowerInvariant(),
            LearningGoal = request.LearningGoal.Trim(),
            DailyTargetMinutes = request.DailyTargetMinutes,
            AnimationsEnabled = request.AnimationsEnabled,
            AudioEnabled = request.AudioEnabled,
            UiLanguage = request.UiLanguage.ToLowerInvariant(),
            Curriculum = request.Curriculum ?? current.Curriculum,
            Deleted = false,
            UpdatedAtUtc = clock.UtcNow
        };

        return await store.UpsertSettingsWithSyncAsync(
            principal.Uid,
            updated,
            request.BaseRevision,
            request.OperationId,
            string.IsNullOrWhiteSpace(request.DeviceId) ? "web-direct" : request.DeviceId.Trim(),
            ct);
    }

    private static UserSettings CreateDefaultSettings(AuthenticatedPrincipal principal, DateTimeOffset now) => new()
    {
        EntityId = "main",
        SchemaVersion = UserSettings.CurrentSchemaVersion,
        Revision = 0,
        Deleted = false,
        UpdatedAtUtc = now,
        DisplayName = principal.DisplayName ?? "",
        Theme = "system",
        LearningGoal = "Ausbildung tại Đức (A1 → B2)",
        DailyTargetMinutes = 20,
        AnimationsEnabled = true,
        AudioEnabled = true,
        UiLanguage = "vi",
        Curriculum = new CurriculumSelection()
    };
}

public sealed class SyncApplicationService(IUserDataStore store, IClock clock)
{
    public const int MaxPullLimit = 100;
    public const int DefaultPullLimit = 50;

    public async Task<SyncPushResponse> PushAsync(
        AuthenticatedPrincipal principal,
        SyncPushRequest request,
        CancellationToken ct)
    {
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);

        var staleOp = request.Operations.FirstOrDefault(op => op.Epoch < retention.MinAcceptedEpoch);
        if (request.Epoch < retention.MinAcceptedEpoch || staleOp is not null)
        {
            var effectiveEpoch = staleOp is not null ? Math.Min(request.Epoch, staleOp.Epoch) : request.Epoch;
            throw new StaleEpochException(
                $"Epoch thiết bị hoặc thao tác ({effectiveEpoch}) đã quá hạn so với minAcceptedEpoch ({retention.MinAcceptedEpoch}). " +
                "Giữ nguyên outbox cục bộ, tải checkpoint mới và thực hiện hòa giải xung đột (reconcile).",
                effectiveEpoch,
                retention.MinAcceptedEpoch,
                retention.CurrentEpoch);
        }

        var results = new List<SyncPushItemResult>(request.Operations.Count);
        foreach (var op in request.Operations)
        {
            if (op.Epoch < retention.MinAcceptedEpoch)
            {
                results.Add(new SyncPushItemResult
                {
                    OperationId = op.OperationId,
                    Status = SyncResultStatus.StaleEpoch,
                    Revision = op.BaseRevision
                });
                continue;
            }

            var itemResult = await store.ApplySyncOperationAtomicAsync(principal.Uid, op, ct);
            results.Add(itemResult);
        }

        await store.UpsertDeviceWatermarkAsync(
            principal.Uid,
            new DeviceWatermark
            {
                DeviceId = request.DeviceId,
                LastAckEpoch = retention.CurrentEpoch,
                OldestPendingEventUtc = request.OldestPendingEventUtc,
                LastSeenAtUtc = clock.UtcNow,
                Retired = false
            },
            ct);

        return new SyncPushResponse
        {
            CurrentEpoch = retention.CurrentEpoch,
            MinAcceptedEpoch = retention.MinAcceptedEpoch,
            ServerTimeUtc = clock.UtcNow,
            Results = results
        };
    }

    public async Task<SyncPullResponse> PullAsync(
        AuthenticatedPrincipal principal,
        string? cursor,
        int? limit,
        int? epoch,
        string? deviceId,
        CancellationToken ct)
    {
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);
        if (epoch.HasValue && epoch.Value < retention.MinAcceptedEpoch)
        {
            throw new StaleEpochException(
                $"Cursor/epoch đồng bộ ({epoch.Value}) đã hết hạn (minAcceptedEpoch={retention.MinAcceptedEpoch}). Cần gọi GET /api/v1/sync/checkpoint để tái đồng bộ.",
                epoch.Value,
                retention.MinAcceptedEpoch,
                retention.CurrentEpoch);
        }

        var boundedLimit = Math.Clamp(limit ?? DefaultPullLimit, 1, MaxPullLimit);
        var pulled = await store.PullChangesAsync(principal.Uid, cursor, boundedLimit, ct);

        if (!string.IsNullOrWhiteSpace(deviceId))
        {
            await store.UpsertDeviceWatermarkAsync(
                principal.Uid,
                new DeviceWatermark
                {
                    DeviceId = deviceId.Trim(),
                    LastAckEpoch = retention.CurrentEpoch,
                    LastAckCursor = pulled.NextCursor ?? cursor,
                    LastSeenAtUtc = clock.UtcNow,
                    Retired = false
                },
                ct);
        }

        return pulled;
    }

    public Task<SyncCheckpointResponse> GetCheckpointAsync(
        AuthenticatedPrincipal principal,
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var boundedPage = Math.Max(1, page);
        var boundedSize = Math.Clamp(pageSize, 1, 50);
        return store.GetCheckpointAsync(principal.Uid, boundedPage, boundedSize, ct);
    }
}

public sealed class BackupRestoreService(IUserDataStore store, IClock clock)
{
    public const string CurrentBackupSchemaVersion = "1.0.0";

    public async Task<BackupEnvelope> ExportAsync(AuthenticatedPrincipal principal, CancellationToken ct)
    {
        var settings = await store.GetSettingsAsync(principal.Uid, ct);
        var devices = await store.GetDevicesAsync(principal.Uid, ct);
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);
        var counts = await store.GetRecordCountsAsync(principal.Uid, ct);

        var contentVersions = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["dictionaryAlpha"] = "v0.1.0-alpha",
            ["settingsSchema"] = UserSettings.CurrentSchemaVersion.ToString()
        };

        var payload = new BackupPayload
        {
            Settings = settings,
            Devices = devices,
            Retention = retention
        };

        var digest = CanonicalHasher.ComputeBackupDigest(
            CurrentBackupSchemaVersion,
            principal.Uid,
            contentVersions,
            counts,
            payload);

        return new BackupEnvelope
        {
            SchemaVersion = CurrentBackupSchemaVersion,
            Uid = principal.Uid,
            ExportedAtUtc = clock.UtcNow,
            ContentVersions = contentVersions,
            RecordCounts = counts,
            Payload = payload,
            Sha256Digest = digest
        };
    }

    /// <summary>
    /// Pure dry-run validation & diff preview. NEVER mutates any stored data.
    /// </summary>
    public async Task<RestorePreviewResponse> PreviewRestoreAsync(
        AuthenticatedPrincipal principal,
        RestorePreviewRequest request,
        CancellationToken ct)
    {
        var errors = new List<string>();
        var diffs = new List<RestoreDiffItem>();
        var backup = request.Backup;

        if (!string.Equals(backup.SchemaVersion, CurrentBackupSchemaVersion, StringComparison.Ordinal))
        {
            errors.Add($"Phiên bản schema backup không hỗ trợ: '{backup.SchemaVersion}' (mong đợi '{CurrentBackupSchemaVersion}').");
        }

        var uidMatches = string.Equals(backup.Uid, principal.Uid, StringComparison.Ordinal);
        if (!uidMatches)
        {
            errors.Add("Không thể khôi phục bản sao lưu thuộc UID tài khoản khác.");
        }

        var expectedDigest = CanonicalHasher.ComputeBackupDigest(
            backup.SchemaVersion,
            backup.Uid,
            backup.ContentVersions,
            backup.RecordCounts,
            backup.Payload);

        var checksumValid = string.Equals(expectedDigest, backup.Sha256Digest, StringComparison.OrdinalIgnoreCase);
        if (!checksumValid)
        {
            errors.Add("Checksum SHA-256 của tệp sao lưu không hợp lệ hoặc tệp đã bị chỉnh sửa.");
        }

        var current = await store.GetSettingsAsync(principal.Uid, ct);
        var incoming = backup.Payload.Settings;

        if (incoming is not null)
        {
            AddDiff(diffs, "displayName", current?.DisplayName ?? "(trống)", incoming.DisplayName);
            AddDiff(diffs, "theme", current?.Theme ?? "system", incoming.Theme);
            AddDiff(diffs, "learningGoal", current?.LearningGoal ?? "", incoming.LearningGoal);
            AddDiff(diffs, "dailyTargetMinutes", (current?.DailyTargetMinutes ?? 20).ToString(), incoming.DailyTargetMinutes.ToString());
            AddDiff(diffs, "animationsEnabled", (current?.AnimationsEnabled ?? true).ToString(), incoming.AnimationsEnabled.ToString());
            AddDiff(diffs, "audioEnabled", (current?.AudioEnabled ?? true).ToString(), incoming.AudioEnabled.ToString());
            AddDiff(diffs, "uiLanguage", current?.UiLanguage ?? "vi", incoming.UiLanguage);
        }

        return new RestorePreviewResponse
        {
            Valid = errors.Count == 0,
            DryRun = true,
            ChecksumValid = checksumValid,
            UidMatchesPrincipal = uidMatches,
            Mode = request.Mode.ToLowerInvariant(),
            Errors = errors,
            Diffs = diffs
        };
    }

    public async Task<RestoreExecuteResponse> ExecuteRestoreAsync(
        AuthenticatedPrincipal principal,
        RestoreExecuteRequest request,
        CancellationToken ct)
    {
        if (!request.Confirmed)
        {
            throw new InvalidBackupException("Bắt buộc xác nhận tường minh (confirmed=true) trước khi khôi phục dữ liệu.");
        }

        var preview = await PreviewRestoreAsync(
            principal,
            new RestorePreviewRequest { Backup = request.Backup, Mode = request.Mode },
            ct);

        if (!preview.Valid)
        {
            throw new InvalidBackupException("Bản sao lưu không hợp lệ, đã hủy khôi phục.", preview.Errors);
        }

        var current = await store.GetSettingsAsync(principal.Uid, ct);
        var incoming = request.Backup.Payload.Settings;
        var mode = request.Mode.ToLowerInvariant();
        var retention = await store.GetRetentionStateAsync(principal.Uid, ct);

        long newRevision = current?.Revision ?? 0;
        if (incoming is not null)
        {
            var merged = mode == "replace" || current is null
                ? incoming with { UpdatedAtUtc = clock.UtcNow, Deleted = false }
                : current with
                {
                    DisplayName = string.IsNullOrWhiteSpace(current.DisplayName) ? incoming.DisplayName : current.DisplayName,
                    Theme = incoming.Theme,
                    LearningGoal = incoming.LearningGoal,
                    DailyTargetMinutes = incoming.DailyTargetMinutes,
                    AnimationsEnabled = incoming.AnimationsEnabled,
                    AudioEnabled = incoming.AudioEnabled,
                    UiLanguage = incoming.UiLanguage,
                    Curriculum = incoming.Curriculum,
                    Deleted = false,
                    UpdatedAtUtc = clock.UtcNow
                };

            var saved = await store.UpsertSettingsWithSyncAsync(
                principal.Uid,
                merged,
                expectedBaseRevision: null,
                operationId: $"restore-{Guid.NewGuid():N}",
                deviceId: "restore-confirmed",
                ct);
            newRevision = saved.Revision;
        }

        return new RestoreExecuteResponse
        {
            Restored = true,
            Mode = mode,
            NewSettingsRevision = newRevision,
            CurrentEpoch = retention.CurrentEpoch,
            RestoredAtUtc = clock.UtcNow
        };
    }

    private static void AddDiff(List<RestoreDiffItem> diffs, string field, string currentVal, string incomingVal)
    {
        if (!string.Equals(currentVal, incomingVal, StringComparison.Ordinal))
        {
            diffs.Add(new RestoreDiffItem
            {
                Field = field,
                CurrentValue = currentVal,
                IncomingValue = incomingVal,
                HasConflict = !string.IsNullOrEmpty(currentVal) && currentVal != "(trống)"
            });
        }
    }
}

public sealed class RetentionPolicyService(IUserDataStore store, IClock clock)
{
    public const int CompactionCandidateThresholdDays = 180;

    public async Task<RetentionStatusResponse> GetStatusAsync(AuthenticatedPrincipal principal, CancellationToken ct)
    {
        var state = await store.GetRetentionStateAsync(principal.Uid, ct);
        var devices = await store.GetDevicesAsync(principal.Uid, ct);
        var counts = await store.GetRecordCountsAsync(principal.Uid, ct);

        var activeDevices = devices.Where(d => !d.Retired).ToList();
        var missingAckDevice = activeDevices.FirstOrDefault(d => d.LastAckEpoch < state.CurrentEpoch);
        var pendingOutboxDevice = activeDevices.FirstOrDefault(d => d.OldestPendingEventUtc.HasValue);
        var staleOfflineDevice = activeDevices.FirstOrDefault(d =>
            (clock.UtcNow - d.LastSeenAtUtc).TotalDays > CompactionCandidateThresholdDays);

        bool eligible = false;
        string reason;

        if (activeDevices.Count == 0)
        {
            reason = "Chưa có watermark thiết bị nào được ghi nhận; không thực hiện compaction tự động.";
        }
        else if (missingAckDevice is not null)
        {
            reason = $"Thiết bị '{missingAckDevice.DeviceId}' chưa ACK epoch hiện tại ({missingAckDevice.LastAckEpoch} < {state.CurrentEpoch}); chặn prune.";
        }
        else if (pendingOutboxDevice is not null)
        {
            reason = $"Thiết bị '{pendingOutboxDevice.DeviceId}' vẫn còn pending outbox chưa đồng bộ; bảo toàn receipts/changes.";
        }
        else if (staleOfflineDevice is not null)
        {
            reason = $"Thiết bị '{staleOfflineDevice.DeviceId}' đã offline > {CompactionCandidateThresholdDays} ngày; yêu cầu chủ dự án backup & retire thiết bị trước khi tăng minAcceptedEpoch.";
        }
        else if (counts.OperationReceipts == 0 && counts.SyncChanges == 0)
        {
            reason = "Không có sync metadata ứng viên cần compact.";
        }
        else
        {
            eligible = true;
            reason = "Tất cả thiết bị đang hoạt động đã ACK watermark; đủ điều kiện xem xét compaction có xác nhận (không tự động xóa lịch sử học).";
        }

        return new RetentionStatusResponse
        {
            CurrentEpoch = state.CurrentEpoch,
            MinAcceptedEpoch = state.MinAcceptedEpoch,
            CompactionCandidateDays = CompactionCandidateThresholdDays,
            SafeCompactionEligible = eligible,
            CompactionBlockReason = reason,
            ReceiptCount = counts.OperationReceipts,
            ChangeCount = counts.SyncChanges,
            Devices = devices
        };
    }
}
