using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using DeutschQuest.Application.Contracts;
using DeutschQuest.Domain.Entities;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace DeutschQuest.Tests;

/// <summary>
/// Live Firebase Auth Emulator + Cloud Firestore Emulator integration tests.
/// Verifies real Firebase Admin ID token validation, transactional Firestore persistence,
/// cross-UID isolation, and direct client Firestore Security Rules denial (403 PERMISSION_DENIED).
/// </summary>
public sealed class FirestoreEmulatorIntegrationTests
{
    private const string ProjectId = "demo-deutschquest";
    private const string AuthEmulatorBase = "http://127.0.0.1:9099";
    private const string FirestoreEmulatorBase = "http://127.0.0.1:8080";
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    [Fact]
    [Trait("Category", "Emulator")]
    public async Task RealFirebaseEmulators_EndToEndAuth_FirestorePersistence_CrossUid_AndRulesDenyDirectClient()
    {
        var authHost = Environment.GetEnvironmentVariable("FIREBASE_AUTH_EMULATOR_HOST");
        var fsHost = Environment.GetEnvironmentVariable("FIRESTORE_EMULATOR_HOST");
        Assert.False(
            string.IsNullOrWhiteSpace(authHost) || string.IsNullOrWhiteSpace(fsHost),
            "Emulator test requires FIREBASE_AUTH_EMULATOR_HOST and FIRESTORE_EMULATOR_HOST (never silently skip; filter with --filter Category!=Emulator when emulators are not started).");

        using var http = new HttpClient();

        // 1. Sign up 3 real users in Firebase Auth Emulator (User A, User B, Unlisted User C)
        var (uidA, tokenA) = await SignUpEmulatorUserAsync(http, $"usera-{Guid.NewGuid():N}@example.test", "TestPass123!");
        var (uidB, tokenB) = await SignUpEmulatorUserAsync(http, $"userb-{Guid.NewGuid():N}@example.test", "TestPass123!");
        var (_, tokenC) = await SignUpEmulatorUserAsync(http, $"userc-{Guid.NewGuid():N}@example.test", "TestPass123!");

        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, cfg) =>
            {
                cfg.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Firebase:ProjectId"] = ProjectId,
                    ["Firebase:AllowedUids"] = $"{uidA},{uidB}",
                    ["Firebase:AllowEmulator"] = "true",
                    ["Firebase:UseInMemoryStoreForTests"] = "false",
                    ["Cors:AllowedOrigins"] = "http://127.0.0.1:5173"
                });
            });
        });

        var clientA = factory.CreateClient();
        clientA.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenA);

        var clientB = factory.CreateClient();
        clientB.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenB);

        var clientC = factory.CreateClient();
        clientC.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenC);

        // 2. Unlisted user C gets 403 Forbidden from real FirebaseAdminTokenVerifier + Allowlist!
        Assert.Equal(HttpStatusCode.Forbidden, (await clientC.GetAsync("/api/v1/me")).StatusCode);

        // 3. User A persists settings into REAL Firestore Emulator via API
        var saveRes = await clientA.PutAsJsonAsync("/api/v1/profile/settings", new UpdateSettingsRequest
        {
            DisplayName = "Emulator User A",
            Theme = "dark",
            LearningGoal = "Ausbildung Pflege",
            DailyTargetMinutes = 40,
            AnimationsEnabled = true,
            AudioEnabled = true,
            UiLanguage = "vi",
            OperationId = $"emu-op-{Guid.NewGuid():N}",
            DeviceId = "emu-test-device"
        });
        Assert.Equal(HttpStatusCode.OK, saveRes.StatusCode);
        var savedA = await saveRes.Content.ReadFromJsonAsync<UserSettings>(JsonOpts);
        Assert.Equal(1, savedA!.Revision);

        // 4. Reload User A from REAL Firestore Emulator -> persisted!
        var loadedA = await clientA.GetFromJsonAsync<UserSettings>("/api/v1/profile/settings", JsonOpts);
        Assert.Equal("Emulator User A", loadedA!.DisplayName);
        Assert.Equal(40, loadedA.DailyTargetMinutes);

        // 4b. Verify Count() aggregation works live via /retention/status & expired cursor returns 410 Gone
        var retentionA = await clientA.GetFromJsonAsync<RetentionStatusResponse>("/api/v1/retention/status", JsonOpts);
        Assert.NotNull(retentionA);
        Assert.Equal(1, retentionA!.ReceiptCount);
        Assert.Equal(1, retentionA.ChangeCount);

        var expiredCursorResp = await clientA.GetAsync("/api/v1/sync/pull?epoch=1&cursor=expired-or-missing-cursor");
        Assert.Equal(HttpStatusCode.Gone, expiredCursorResp.StatusCode);

        // 5. User B cannot see User A's persisted Firestore data!
        var loadedB = await clientB.GetFromJsonAsync<UserSettings>("/api/v1/profile/settings", JsonOpts);
        Assert.NotEqual("Emulator User A", loadedB!.DisplayName);
        Assert.Equal(0, loadedB.Revision);

        // 6. Verify firestore.rules DENIES direct client read & write to /users/{uidA}/settings/main even with User A's valid ID token!
        var directDocUrl = $"{FirestoreEmulatorBase}/v1/projects/{ProjectId}/databases/(default)/documents/users/{uidA}/settings/main";
        using var directReadReq = new HttpRequestMessage(HttpMethod.Get, directDocUrl);
        directReadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokenA);
        var directReadResp = await http.SendAsync(directReadReq);
        Assert.Equal(HttpStatusCode.Forbidden, directReadResp.StatusCode);

        using var directWriteReq = new HttpRequestMessage(HttpMethod.Patch, directDocUrl)
        {
            Content = JsonContent.Create(new { fields = new { hacked = new { booleanValue = true } } })
        };
        directWriteReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokenA);
        var directWriteResp = await http.SendAsync(directWriteReq);
        Assert.Equal(HttpStatusCode.Forbidden, directWriteResp.StatusCode);
    }

    private static async Task<(string Uid, string IdToken)> SignUpEmulatorUserAsync(HttpClient http, string email, string password)
    {
        var resp = await http.PostAsJsonAsync(
            $"{AuthEmulatorBase}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key",
            new { email, password, returnSecureToken = true });
        resp.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        return (
            doc.RootElement.GetProperty("localId").GetString()!,
            doc.RootElement.GetProperty("idToken").GetString()!);
    }
}
