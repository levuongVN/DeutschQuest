using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using DeutschQuest.Domain.Entities;

namespace DeutschQuest.Domain.Security;

public static class CanonicalHasher
{
    public static readonly JsonSerializerOptions CanonicalOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = false
    };

    public static string ComputeBackupDigest(
        string schemaVersion,
        string uid,
        Dictionary<string, string> contentVersions,
        BackupRecordCounts counts,
        BackupPayload payload)
    {
        var canonicalObject = new
        {
            schemaVersion,
            uid,
            contentVersions = new SortedDictionary<string, string>(contentVersions, StringComparer.Ordinal),
            recordCounts = counts,
            payload
        };

        var bytes = JsonSerializer.SerializeToUtf8Bytes(canonicalObject, CanonicalOptions);
        var hash = SHA256.HashData(bytes);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
