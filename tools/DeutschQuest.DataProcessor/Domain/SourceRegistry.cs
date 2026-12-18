using System.Text.Json;
using System.Text.Json.Serialization;

namespace DeutschQuest.DataProcessor.Domain;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum PermissionStatus
{
    Approved,
    ApprovedConditional,
    InternalReference,
    BlockedRedistribution,
    ReferenceOnly
}

public sealed record SourceComponentDescriptor
{
    public required string Role { get; init; }
    public required string FileName { get; init; }
    public required string OfficialUrl { get; init; }
    public required string ExpectedSha256 { get; init; }
    public required long ExpectedBytes { get; init; }
}

public sealed record SourceDescriptor
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string Format { get; init; }
    public required string FileName { get; init; }
    public required string OfficialUrl { get; init; }
    public required string License { get; init; }
    public required string LicenseGroup { get; init; }
    public required PermissionStatus PermissionStatus { get; init; }
    public required bool PublicExportAllowed { get; init; }
    public required string Attribution { get; init; }
    public required string Obligations { get; init; }
    public string ExpectedSha256 { get; init; } = "";
    public long ExpectedBytes { get; init; }
    public List<SourceComponentDescriptor> Components { get; init; } = [];
    public string Notes { get; init; } = "";
}

public sealed record SourceRegistryDocument
{
    public required string SchemaVersion { get; init; }
    public required string UpdatedAt { get; init; }
    public required List<SourceDescriptor> Sources { get; init; }

    public SourceDescriptor? FindById(string sourceId) =>
        Sources.FirstOrDefault(s => string.Equals(s.Id, sourceId, StringComparison.OrdinalIgnoreCase));

    public static SourceRegistryDocument Load(string path)
    {
        var json = File.ReadAllText(path);
        var doc = JsonSerializer.Deserialize<SourceRegistryDocument>(json, CanonicalJson.ReadOptions)
            ?? throw new InvalidDataException($"Không thể đọc source registry từ '{path}'.");
        return doc;
    }
}
