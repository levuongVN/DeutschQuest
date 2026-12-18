using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Contracts;
using DeutschQuest.Application.Exceptions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Infrastructure.Options;
using DeutschQuest.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace DeutschQuest.Tests;

public sealed class ManualClock(DateTimeOffset start) : IClock
{
    public DateTimeOffset UtcNow { get; set; } = start;
}

public sealed class StubTokenVerifier : IFirebaseTokenVerifier
{
    public Task<AuthenticatedPrincipal> VerifyIdTokenAsync(string idToken, CancellationToken ct) => idToken switch
    {
        "token-user-a" => Task.FromResult(new AuthenticatedPrincipal("uid-user-a", "usera@example.test", "User A", true)),
        "token-user-b" => Task.FromResult(new AuthenticatedPrincipal("uid-user-b", "userb@example.test", "User B", true)),
        "token-unlisted" => Task.FromResult(new AuthenticatedPrincipal("uid-unlisted", "outsider@example.test", "Outsider", true)),
        _ => throw new UnauthorizedPrincipalException("Invalid test token")
    };
}

public sealed class TestApiFactory : WebApplicationFactory<Program>
{
    public ManualClock Clock { get; } = new(new DateTimeOffset(2026, 12, 18, 10, 0, 0, TimeSpan.Zero));

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, cfg) =>
        {
            cfg.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Firebase:ProjectId"] = "demo-deutschquest",
                ["Firebase:AllowedUids"] = "uid-user-a,uid-user-b",
                ["Firebase:AllowEmulator"] = "true",
                ["Firebase:UseInMemoryStoreForTests"] = "true",
                ["Cors:AllowedOrigins"] = "http://127.0.0.1:5173"
            });
        });

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IFirebaseTokenVerifier>();
            services.AddSingleton<IFirebaseTokenVerifier, StubTokenVerifier>();
            services.RemoveAll<IUserDataStore>();
            services.AddSingleton<IUserDataStore, InMemoryUserDataStore>();
            services.RemoveAll<IClock>();
            services.AddSingleton<IClock>(Clock);
        });
    }

    public HttpClient CreateAuthorizedClient(string token)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }
}

public sealed class ApiAuthSecurityAndSyncTests
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    [Fact]
    public async Task HealthAndOpenApi_RespondWithoutAuthOrDbDependency()
    {
        await using var factory = new TestApiFactory();
        var client = factory.CreateClient();

        var health = await client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, health.StatusCode);

        var openapi = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, openapi.StatusCode);
        var json = await openapi.Content.ReadAsStringAsync();
        Assert.Contains("/api/v1/me", json);
    }

    [Fact]
    public async Task Auth_Returns401OnMissingOrInvalidToken_And403OnNonAllowlistedUid()
    {
        await using var factory = new TestApiFactory();
        var anon = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/v1/me")).StatusCode);

        var bad = factory.CreateAuthorizedClient("invalid-token");
        Assert.Equal(HttpStatusCode.Unauthorized, (await bad.GetAsync("/api/v1/me")).StatusCode);

        var unlisted = factory.CreateAuthorizedClient("token-unlisted");
        Assert.Equal(HttpStatusCode.Forbidden, (await unlisted.GetAsync("/api/v1/me")).StatusCode);
    }

    [Fact]
    public async Task CrossUidIsolation_UserACannotReadModifyOrRestoreUserBData()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");
        var clientB = factory.CreateAuthorizedClient("token-user-b");

        // User A saves settings
        var putA = await clientA.PutAsJsonAsync("/api/v1/profile/settings", new UpdateSettingsRequest
        {
            DisplayName = "An Nguyễn",
            Theme = "dark",
            LearningGoal = "Điều dưỡng A1-B2",
            DailyTargetMinutes = 30,
            AnimationsEnabled = true,
            AudioEnabled = true,
            UiLanguage = "vi"
        });
        Assert.Equal(HttpStatusCode.OK, putA.StatusCode);

        // User B must NOT see User A's settings
        var meB = await clientB.GetFromJsonAsync<UserProfileResponse>("/api/v1/me", JsonOpts);
        Assert.NotNull(meB);
        Assert.Equal("uid-user-b", meB!.Uid);
        Assert.NotEqual("An Nguyễn", meB.Settings.DisplayName);
        Assert.Equal(20, meB.Settings.DailyTargetMinutes);

        // Export User A backup -> User B tries to preview/restore User A's backup -> MUST be rejected!
        var backupA = await clientA.GetFromJsonAsync<BackupEnvelope>("/api/v1/backup/export", JsonOpts);
        Assert.NotNull(backupA);

        var previewByB = await clientB.PostAsJsonAsync("/api/v1/backup/preview", new RestorePreviewRequest
        {
            Backup = backupA!,
            Mode = "replace"
        });
        var previewBody = await previewByB.Content.ReadFromJsonAsync<RestorePreviewResponse>(JsonOpts);
        Assert.False(previewBody!.Valid);
        Assert.False(previewBody.UidMatchesPrincipal);

        var restoreByB = await clientB.PostAsJsonAsync("/api/v1/backup/restore", new RestoreExecuteRequest
        {
            Backup = backupA!,
            Mode = "replace",
            Confirmed = true
        });
        Assert.Equal(HttpStatusCode.BadRequest, restoreByB.StatusCode);
    }

    [Fact]
    public async Task Validation_RejectsInvalidPayloadAndBatchLimitOver50()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        var badSettings = await clientA.PutAsJsonAsync("/api/v1/profile/settings", new UpdateSettingsRequest
        {
            Theme = "neon-invalid",
            LearningGoal = "",
            DailyTargetMinutes = 999,
            AnimationsEnabled = true,
            AudioEnabled = true,
            UiLanguage = "xx"
        });
        Assert.Equal(HttpStatusCode.BadRequest, badSettings.StatusCode);

        // Batch > 50 operations must be rejected
        var tooManyOps = Enumerable.Range(1, 51).Select(i => new SyncOperation
        {
            OperationId = $"op-{i}",
            DeviceId = "dev-1",
            EntityType = "note",
            EntityId = $"n-{i}",
            OperationType = SyncOperationType.Upsert,
            BaseRevision = 0,
            SchemaVersion = 1,
            Epoch = 1,
            ClientTimestampUtc = factory.Clock.UtcNow
        }).ToList();

        var badPush = await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-1",
            Epoch = 1,
            Operations = tooManyOps
        });
        Assert.Equal(HttpStatusCode.BadRequest, badPush.StatusCode);
    }

    [Fact]
    public async Task Sync_HandlesLostAckDuplicateReplay_StaleRevisionConflict_AndTombstoneNonResurrection()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        var op1 = new SyncOperation
        {
            OperationId = "op-settings-1",
            DeviceId = "dev-laptop",
            EntityType = "settings",
            EntityId = "main",
            OperationType = SyncOperationType.Upsert,
            BaseRevision = 0,
            SchemaVersion = 1,
            Epoch = 1,
            Payload = JsonSerializer.SerializeToElement(new UserSettings
            {
                DisplayName = "Minh",
                Theme = "dark",
                LearningGoal = "Ausbildung IT",
                DailyTargetMinutes = 25
            }),
            ClientTimestampUtc = factory.Clock.UtcNow
        };

        // Push 1 (simulate client lost ACK) -> Applied rev 1
        var push1 = await (await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-laptop",
            Epoch = 1,
            Operations = [op1]
        })).Content.ReadFromJsonAsync<SyncPushResponse>(JsonOpts);
        Assert.Equal(SyncResultStatus.Applied, push1!.Results[0].Status);
        Assert.Equal(1, push1.Results[0].Revision);

        // Push 2 with EXACT same operationId (retry after lost ACK) -> DuplicateReplay, rev STILL 1!
        var push2 = await (await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-laptop",
            Epoch = 1,
            Operations = [op1]
        })).Content.ReadFromJsonAsync<SyncPushResponse>(JsonOpts);
        Assert.Equal(SyncResultStatus.DuplicateReplay, push2!.Results[0].Status);
        Assert.Equal(1, push2.Results[0].Revision);
        Assert.Equal(push1.Results[0].ChangeId, push2.Results[0].ChangeId);

        // Push 3 with stale baseRevision=0 -> Conflict with server snapshot!
        var staleOp = op1 with { OperationId = "op-settings-stale", BaseRevision = 0 };
        var push3 = await (await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-phone",
            Epoch = 1,
            Operations = [staleOp]
        })).Content.ReadFromJsonAsync<SyncPushResponse>(JsonOpts);
        Assert.Equal(SyncResultStatus.Conflict, push3!.Results[0].Status);
        Assert.Equal(1, push3.Results[0].Conflict!.ServerRevision);

        // Tombstone test: create note -> delete note -> try to resurrect same note ID -> TombstoneRejected!
        var createNote = new SyncOperation
        {
            OperationId = "op-note-create",
            DeviceId = "dev-laptop",
            EntityType = "note",
            EntityId = "note-1",
            OperationType = SyncOperationType.Upsert,
            BaseRevision = 0,
            SchemaVersion = 1,
            Epoch = 1,
            Payload = JsonSerializer.SerializeToElement(new { text = "Hallo Welt" }),
            ClientTimestampUtc = factory.Clock.UtcNow
        };
        var deleteNote = createNote with { OperationId = "op-note-delete", OperationType = SyncOperationType.Delete, BaseRevision = 1, Payload = null };
        var resurrectNote = createNote with { OperationId = "op-note-resurrect", OperationType = SyncOperationType.Upsert, BaseRevision = 2 };

        var noteRes = await (await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-laptop",
            Epoch = 1,
            Operations = [createNote, deleteNote, resurrectNote]
        })).Content.ReadFromJsonAsync<SyncPushResponse>(JsonOpts);

        Assert.Equal(SyncResultStatus.Applied, noteRes!.Results[0].Status);
        Assert.Equal(SyncResultStatus.Applied, noteRes.Results[1].Status);
        Assert.Equal(SyncResultStatus.TombstoneRejected, noteRes.Results[2].Status);
    }

    [Fact]
    public async Task Retention_RejectsStaleEpoch410_BlocksCompactionWhenDeviceOfflineOver180Days_AndSupportsCheckpoint()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        // Record device 1 active at day 0
        await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-old-phone",
            Epoch = 1,
            Operations =
            [
                new SyncOperation
                {
                    OperationId = "op-day0",
                    DeviceId = "dev-old-phone",
                    EntityType = "settings",
                    EntityId = "main",
                    OperationType = SyncOperationType.Upsert,
                    BaseRevision = 0,
                    SchemaVersion = 1,
                    Epoch = 1,
                    Payload = JsonSerializer.SerializeToElement(new UserSettings { Theme = "light", LearningGoal = "A1", DailyTargetMinutes = 15 }),
                    ClientTimestampUtc = factory.Clock.UtcNow
                }
            ]
        });

        // Advance clock by 190 days -> retention status MUST block automatic compaction because dev-old-phone is > 180d offline!
        factory.Clock.UtcNow = factory.Clock.UtcNow.AddDays(190);
        var retentionStatus = await clientA.GetFromJsonAsync<RetentionStatusResponse>("/api/v1/retention/status", JsonOpts);
        Assert.False(retentionStatus!.SafeCompactionEligible);
        Assert.Contains("180", retentionStatus.CompactionBlockReason);

        // Advance minAcceptedEpoch to 2 (simulating owner-approved compaction checkpoint)
        var store = factory.Services.GetRequiredService<IUserDataStore>();
        await store.AdvanceMinAcceptedEpochAsync("uid-user-a", 2, "cp-epoch-2", CancellationToken.None);

        // Stale device still at epoch=1 pushes -> server MUST reject with 410 Gone (never replay blindly!)
        var stalePush = await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-old-phone",
            Epoch = 1,
            Operations =
            [
                new SyncOperation
                {
                    OperationId = "op-stale-190d",
                    DeviceId = "dev-old-phone",
                    EntityType = "settings",
                    EntityId = "main",
                    OperationType = SyncOperationType.Upsert,
                    BaseRevision = 1,
                    SchemaVersion = 1,
                    Epoch = 1,
                    Payload = JsonSerializer.SerializeToElement(new UserSettings { Theme = "dark", LearningGoal = "Stale", DailyTargetMinutes = 10 }),
                    ClientTimestampUtc = factory.Clock.UtcNow
                }
            ]
        });
        Assert.Equal(HttpStatusCode.Gone, stalePush.StatusCode);

        // Stale pull with epoch=1 also returns 410 Gone
        var stalePull = await clientA.GetAsync("/api/v1/sync/pull?epoch=1&limit=10");
        Assert.Equal(HttpStatusCode.Gone, stalePull.StatusCode);

        // Client fetches checkpoint snapshot to rebase safely
        var checkpoint = await clientA.GetFromJsonAsync<SyncCheckpointResponse>("/api/v1/sync/checkpoint?page=1&pageSize=10", JsonOpts);
        Assert.NotNull(checkpoint);
        Assert.Equal(2, checkpoint!.MinAcceptedEpoch);
        Assert.Single(checkpoint.Entities);
    }

    [Fact]
    public async Task BackupAndRestore_ValidatesChecksum_DryRunMakesZeroWrites_AndConfirmedRestores()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        await clientA.PutAsJsonAsync("/api/v1/profile/settings", new UpdateSettingsRequest
        {
            DisplayName = "Lan",
            Theme = "dark",
            LearningGoal = "B1 Ausbildung",
            DailyTargetMinutes = 35,
            AnimationsEnabled = true,
            AudioEnabled = true,
            UiLanguage = "vi"
        });

        var exported = await clientA.GetFromJsonAsync<BackupEnvelope>("/api/v1/backup/export", JsonOpts);
        Assert.NotNull(exported);
        Assert.Equal("uid-user-a", exported!.Uid);
        Assert.False(string.IsNullOrWhiteSpace(exported.Sha256Digest));

        // Modify live settings to different values
        await clientA.PutAsJsonAsync("/api/v1/profile/settings", new UpdateSettingsRequest
        {
            DisplayName = "Lan Updated",
            Theme = "light",
            LearningGoal = "Changed Goal",
            DailyTargetMinutes = 10,
            AnimationsEnabled = false,
            AudioEnabled = false,
            UiLanguage = "vi"
        });

        // 1. Tampered checksum fails preview
        var tampered = exported with { Sha256Digest = new string('0', 64) };
        var tamperedRes = await (await clientA.PostAsJsonAsync("/api/v1/backup/preview", new RestorePreviewRequest
        {
            Backup = tampered,
            Mode = "replace"
        })).Content.ReadFromJsonAsync<RestorePreviewResponse>(JsonOpts);
        Assert.False(tamperedRes!.Valid);
        Assert.False(tamperedRes.ChecksumValid);

        // 2. Dry-run preview shows diffs WITHOUT modifying live settings!
        var previewRes = await (await clientA.PostAsJsonAsync("/api/v1/backup/preview", new RestorePreviewRequest
        {
            Backup = exported,
            Mode = "replace"
        })).Content.ReadFromJsonAsync<RestorePreviewResponse>(JsonOpts);
        Assert.True(previewRes!.Valid);
        Assert.True(previewRes.DryRun);
        Assert.NotEmpty(previewRes.Diffs);

        var stillLive = await clientA.GetFromJsonAsync<UserSettings>("/api/v1/profile/settings", JsonOpts);
        Assert.Equal("Changed Goal", stillLive!.LearningGoal); // Dry-run did NOT mutate!

        // 3. Execute restore with confirmed=false rejected
        var unconfirmed = await clientA.PostAsJsonAsync("/api/v1/backup/restore", new RestoreExecuteRequest
        {
            Backup = exported,
            Mode = "replace",
            Confirmed = false
        });
        Assert.Equal(HttpStatusCode.BadRequest, unconfirmed.StatusCode);

        // 4. Execute restore with confirmed=true succeeds
        var executed = await (await clientA.PostAsJsonAsync("/api/v1/backup/restore", new RestoreExecuteRequest
        {
            Backup = exported,
            Mode = "replace",
            Confirmed = true
        })).Content.ReadFromJsonAsync<RestoreExecuteResponse>(JsonOpts);
        Assert.True(executed!.Restored);

        var restored = await clientA.GetFromJsonAsync<UserSettings>("/api/v1/profile/settings", JsonOpts);
        Assert.Equal("B1 Ausbildung", restored!.LearningGoal);
        Assert.Equal(35, restored.DailyTargetMinutes);
    }

    [Fact]
    public void ProductionGuard_FailsClosedOnEmulatorOrMissingCredentials()
    {
        var emuInProd = new FirebaseOptions
        {
            ProjectId = "demo-deutschquest",
            AllowedUids = "uid-1",
            AllowEmulator = true
        };
        Assert.Throws<InvalidOperationException>(() => emuInProd.ValidateOrThrow(isProduction: true));

        var missingAllowlistInProd = new FirebaseOptions
        {
            ProjectId = "real-project-id",
            AllowedUids = "",
            AllowEmulator = false
        };
        Assert.Throws<InvalidOperationException>(() => missingAllowlistInProd.ValidateOrThrow(isProduction: true));
    }

    [Fact]
    public async Task RequestSizeLimit_RejectsPayloadsOver256KiBWith413()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        var hugeJson = "{\"deviceId\":\"dev-1\",\"epoch\":1,\"operations\":[],\"pad\":\"" + new string('x', 270 * 1024) + "\"}";
        using var content = new StringContent(hugeJson, Encoding.UTF8, "application/json");
        var resp = await clientA.PostAsync("/api/v1/sync/push", content);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, resp.StatusCode);
    }

    [Fact]
    public async Task Retention_BlocksCompactionOnMissingDeviceAck_AndRejectsOldEpochExpiredReceiptReplay()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");
        var store = factory.Services.GetRequiredService<IUserDataStore>();

        // Register a device whose LastAckEpoch < CurrentEpoch (missing ACK watermark)
        await store.UpsertDeviceWatermarkAsync("uid-user-a", new DeviceWatermark
        {
            DeviceId = "dev-unacked",
            LastAckEpoch = 0,
            LastAckCursor = null,
            OldestPendingEventUtc = factory.Clock.UtcNow.AddDays(-5),
            LastSeenAtUtc = factory.Clock.UtcNow,
            Retired = false
        }, CancellationToken.None);

        var retention = await clientA.GetFromJsonAsync<RetentionStatusResponse>("/api/v1/retention/status", JsonOpts);
        Assert.False(retention!.SafeCompactionEligible);
        Assert.Contains("chưa ACK", retention.CompactionBlockReason, StringComparison.OrdinalIgnoreCase);

        // Advance epoch to 3 -> an old operation with epoch=1 (expired receipt window) MUST be rejected with 410 Gone, never replayed as new!
        await store.AdvanceMinAcceptedEpochAsync("uid-user-a", 3, "cp-3", CancellationToken.None);
        var replayAttempt = await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-unacked",
            Epoch = 3,
            Operations =
            [
                new SyncOperation
                {
                    OperationId = "op-from-expired-epoch",
                    DeviceId = "dev-unacked",
                    EntityType = "note",
                    EntityId = "note-old",
                    OperationType = SyncOperationType.Upsert,
                    BaseRevision = 0,
                    SchemaVersion = 1,
                    Epoch = 1,
                    Payload = JsonSerializer.SerializeToElement(new { text = "old" }),
                    ClientTimestampUtc = factory.Clock.UtcNow.AddDays(-200)
                }
            ]
        });
        Assert.Equal(HttpStatusCode.Gone, replayAttempt.StatusCode);
    }

    [Fact]
    public async Task SyncPull_ReturnsBoundedPagesWithCursorAndIncludesTombstones()
    {
        await using var factory = new TestApiFactory();
        var clientA = factory.CreateAuthorizedClient("token-user-a");

        // Push 3 sequential operations (2 creates + 1 delete tombstone)
        var ops = new List<SyncOperation>
        {
            new()
            {
                OperationId = "p-1", DeviceId = "dev-1", EntityType = "note", EntityId = "n-1",
                OperationType = SyncOperationType.Upsert, BaseRevision = 0, SchemaVersion = 1, Epoch = 1,
                Payload = JsonSerializer.SerializeToElement(new { text = "one" }), ClientTimestampUtc = factory.Clock.UtcNow
            },
            new()
            {
                OperationId = "p-2", DeviceId = "dev-1", EntityType = "note", EntityId = "n-2",
                OperationType = SyncOperationType.Upsert, BaseRevision = 0, SchemaVersion = 1, Epoch = 1,
                Payload = JsonSerializer.SerializeToElement(new { text = "two" }), ClientTimestampUtc = factory.Clock.UtcNow
            },
            new()
            {
                OperationId = "p-3", DeviceId = "dev-1", EntityType = "note", EntityId = "n-1",
                OperationType = SyncOperationType.Delete, BaseRevision = 1, SchemaVersion = 1, Epoch = 1,
                Payload = null, ClientTimestampUtc = factory.Clock.UtcNow
            }
        };

        var pushResp = await clientA.PostAsJsonAsync("/api/v1/sync/push", new SyncPushRequest
        {
            DeviceId = "dev-1",
            Epoch = 1,
            Operations = ops
        });
        Assert.Equal(HttpStatusCode.OK, pushResp.StatusCode);

        // Page 1 (limit=2) -> hasMore = true
        var page1 = await clientA.GetFromJsonAsync<SyncPullResponse>("/api/v1/sync/pull?limit=2&epoch=1&deviceId=dev-1", JsonOpts);
        Assert.NotNull(page1);
        Assert.Equal(2, page1!.Changes.Count);
        Assert.True(page1.HasMore);
        Assert.False(string.IsNullOrWhiteSpace(page1.NextCursor));

        // Page 2 using nextCursor -> remaining tombstone change
        var page2 = await clientA.GetFromJsonAsync<SyncPullResponse>(
            $"/api/v1/sync/pull?limit=2&epoch=1&deviceId=dev-1&cursor={Uri.EscapeDataString(page1.NextCursor!)}", JsonOpts);
        Assert.NotNull(page2);
        Assert.Single(page2!.Changes);
        Assert.True(page2.Changes[0].Deleted);
        Assert.False(page2.HasMore);

        // Expired / unknown cursor MUST return 410 Gone (never silently reset to beginning)
        var expiredCursorResp = await clientA.GetAsync("/api/v1/sync/pull?limit=2&epoch=1&deviceId=dev-1&cursor=compacted-missing-cursor");
        Assert.Equal(HttpStatusCode.Gone, expiredCursorResp.StatusCode);
    }
}
