namespace DeutschQuest.Infrastructure.Options;

public sealed class FirebaseOptions
{
    public const string SectionName = "Firebase";

    public string ProjectId { get; set; } = "";
    public string AllowedUids { get; set; } = "";
    public bool AllowEmulator { get; set; } = false;
    public bool UseInMemoryStoreForTests { get; set; } = false;
    public bool LocalNoFirebaseMode { get; set; } = false;

    public HashSet<string> GetAllowedUidSet() =>
        AllowedUids
            .Split([',', ';', ' '], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToHashSet(StringComparer.Ordinal);

    public void ValidateOrThrow(bool isProduction)
    {
        if (string.IsNullOrWhiteSpace(ProjectId))
        {
            throw new InvalidOperationException("Thiếu cấu hình bắt buộc Firebase:ProjectId.");
        }

        var authEmu = Environment.GetEnvironmentVariable("FIREBASE_AUTH_EMULATOR_HOST");
        var fsEmu = Environment.GetEnvironmentVariable("FIRESTORE_EMULATOR_HOST");

        if (isProduction)
        {
            if (AllowEmulator)
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: Không được bật Firebase:AllowEmulator=true trong môi trường Production.");
            }
            if (!string.IsNullOrWhiteSpace(authEmu) || !string.IsNullOrWhiteSpace(fsEmu))
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: Phát hiện biến môi trường Firebase Emulator trong Production.");
            }
            if (ProjectId.StartsWith("demo-", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: ProjectId 'demo-*' chỉ dành cho Firebase Local Emulator.");
            }
            if (UseInMemoryStoreForTests)
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: Không được dùng InMemory store trong môi trường Production.");
            }
            if (LocalNoFirebaseMode)
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: Không được bật Firebase:LocalNoFirebaseMode=true trong môi trường Production.");
            }
            if (GetAllowedUidSet().Count == 0)
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: Thiếu Firebase:AllowedUids trong môi trường Production.");
            }
            var creds = Environment.GetEnvironmentVariable("GOOGLE_APPLICATION_CREDENTIALS");
            if (string.IsNullOrWhiteSpace(creds) || !File.Exists(creds))
            {
                throw new InvalidOperationException(
                    "FAIL CLOSED: Thiếu GOOGLE_APPLICATION_CREDENTIALS hợp lệ trong môi trường Production.");
            }
        }
    }
}

public sealed class CorsOptions
{
    public const string SectionName = "Cors";
    public string AllowedOrigins { get; set; } = "http://127.0.0.1:5173,http://localhost:5173";

    public string[] GetOrigins() =>
        AllowedOrigins
            .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
