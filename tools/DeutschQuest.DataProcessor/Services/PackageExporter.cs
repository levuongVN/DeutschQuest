using System.IO.Compression;
using System.Text;
using System.Text.Json;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Storage;

namespace DeutschQuest.DataProcessor.Services;

public sealed record ShardDescriptor
{
    public required string Id { get; init; }
    public required string Kind { get; init; }
    public required string Path { get; init; }
    public required string Encoding { get; init; }
    public required long CompressedBytes { get; init; }
    public required long UncompressedBytes { get; init; }
    public required string Sha256 { get; init; }
    public required int RecordCount { get; init; }
}

public sealed record PackSourceAttribution
{
    public required string SourceId { get; init; }
    public required string Name { get; init; }
    public required string License { get; init; }
    public required string Attribution { get; init; }
    public required string Obligations { get; init; }
}

public sealed record PackageManifest
{
    public required string SchemaVersion { get; init; }
    public required string DatasetVersion { get; init; }
    public required string LicenseGroup { get; init; }
    public required List<PackSourceAttribution> Sources { get; init; }
    public required Dictionary<string, long> RecordCounts { get; init; }
    public required List<ShardDescriptor> Shards { get; init; }
    public required Dictionary<string, string> PreviousVersionMigrationMap { get; init; }
    public required string CanonicalContentSha256 { get; init; }
}

public sealed record ExportResult
{
    public required string DatasetVersion { get; init; }
    public required string OutputRoot { get; init; }
    public required List<PackageManifest> Manifests { get; init; }
    public required bool DryRun { get; init; }
}

public sealed class PackageExporter
{
    public const long HardMaxShardBytes = 25L * 1024 * 1024;
    public long TargetMaxUncompressedShardBytes { get; init; } = 2L * 1024 * 1024;

    public ExportResult ExportAllApprovedPacks(
        StagingDatabase staging,
        SourceRegistryDocument registry,
        string outputRoot,
        string datasetVersion,
        bool dryRun = false)
    {
        var allowedGroups = registry.Sources
            .Where(s => s.PublicExportAllowed)
            .GroupBy(s => s.LicenseGroup, StringComparer.Ordinal)
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .ToList();

        var manifests = new List<PackageManifest>();

        foreach (var group in allowedGroups)
        {
            var groupName = group.Key;
            var lexemes = staging.LoadLexemesByLicenseGroup(groupName);
            var forms = staging.LoadFormsForLicenseGroup(groupName);
            var pairs = staging.LoadSentencePairsByLicenseGroup(groupName);

            if (lexemes.Count == 0 && pairs.Count == 0)
            {
                continue;
            }

            var packDir = Path.Combine(outputRoot, datasetVersion, groupName);
            var shards = new List<ShardDescriptor>();

            if (lexemes.Count > 0)
            {
                // Deterministic sort by LexemeId
                var orderedLexemes = lexemes.OrderBy(l => l.LexemeId, StringComparer.Ordinal).ToList();
                var lexShards = WriteChunkedShards(packDir, "lexemes", orderedLexemes, dryRun);
                shards.AddRange(lexShards);

                // Build deterministic lookup indexes: exact, prefix, form, vi_reverse
                var exactIndex = BuildExactIndex(orderedLexemes);
                shards.Add(WriteSingleShard(packDir, "index-exact", "index", "indexes/exact.json.gz", exactIndex, exactIndex.Count, dryRun));

                var prefixIndex = BuildPrefixIndex(orderedLexemes);
                shards.Add(WriteSingleShard(packDir, "index-prefix", "index", "indexes/prefix.json.gz", prefixIndex, prefixIndex.Count, dryRun));

                var formIndex = BuildFormIndex(forms);
                shards.Add(WriteSingleShard(packDir, "index-form", "index", "indexes/form.json.gz", formIndex, formIndex.Count, dryRun));

                var viReverseIndex = BuildVietnameseReverseIndex(orderedLexemes);
                shards.Add(WriteSingleShard(packDir, "index-vi-reverse", "index", "indexes/vi-reverse.json.gz", viReverseIndex, viReverseIndex.Count, dryRun));
            }

            if (pairs.Count > 0)
            {
                var orderedPairs = pairs.OrderBy(p => p.PairId, StringComparer.Ordinal).ToList();
                var pairShards = WriteChunkedShards(packDir, "sentences", orderedPairs, dryRun);
                shards.AddRange(pairShards);
            }

            foreach (var shard in shards)
            {
                if (shard.CompressedBytes >= HardMaxShardBytes)
                {
                    throw new InvalidOperationException(
                        $"Shard '{shard.Path}' có kích thước nén {shard.CompressedBytes} bytes vượt trần cứng {HardMaxShardBytes} bytes (25 MiB).");
                }
            }

            var attributions = group
                .OrderBy(s => s.Id, StringComparer.Ordinal)
                .Select(s => new PackSourceAttribution
                {
                    SourceId = s.Id,
                    Name = s.Name,
                    License = s.License,
                    Attribution = s.Attribution,
                    Obligations = s.Obligations
                })
                .ToList();

            var shardHashConcat = string.Join("\n", shards.OrderBy(s => s.Path, StringComparer.Ordinal).Select(s => $"{s.Path}:{s.Sha256}"));
            var canonicalContentSha = TextNormalization.ComputeSha256Hex(Encoding.UTF8.GetBytes(shardHashConcat));

            var manifest = new PackageManifest
            {
                SchemaVersion = "1.1.0",
                DatasetVersion = datasetVersion,
                LicenseGroup = groupName,
                Sources = attributions,
                RecordCounts = new Dictionary<string, long>(StringComparer.Ordinal)
                {
                    ["lexemes"] = lexemes.Count,
                    ["senses"] = lexemes.Sum(l => l.Senses.Count),
                    ["forms"] = forms.Count,
                    ["sentencePairs"] = pairs.Count,
                    ["reviewedCoreEntries"] = lexemes.Count(l => l.Layer == "core" && l.ReviewStatus == ReviewStatus.Published)
                },
                Shards = shards.OrderBy(s => s.Path, StringComparer.Ordinal).ToList(),
                PreviousVersionMigrationMap = staging.LoadIdMigrations(),
                CanonicalContentSha256 = canonicalContentSha
            };

            if (!dryRun)
            {
                var manifestJson = JsonSerializer.Serialize(manifest, CanonicalJson.PrettyOptions);
                WriteFileAtomic(Path.Combine(packDir, "manifest.json"), Encoding.UTF8.GetBytes(manifestJson));
                WriteFileAtomic(Path.Combine(packDir, "LICENSE_NOTICES.md"), Encoding.UTF8.GetBytes(RenderLicenseNotices(manifest)));
            }

            manifests.Add(manifest);
        }

        return new ExportResult
        {
            DatasetVersion = datasetVersion,
            OutputRoot = outputRoot,
            Manifests = manifests,
            DryRun = dryRun
        };
    }

    public static (bool Valid, List<string> Errors) VerifyPackage(string packDir)
    {
        var errors = new List<string>();
        var manifestPath = Path.Combine(packDir, "manifest.json");
        if (!File.Exists(manifestPath))
        {
            errors.Add($"Thiếu manifest.json tại '{packDir}'.");
            return (false, errors);
        }

        if (!File.Exists(Path.Combine(packDir, "LICENSE_NOTICES.md")))
        {
            errors.Add($"Thiếu LICENSE_NOTICES.md tại '{packDir}'.");
        }

        var manifest = JsonSerializer.Deserialize<PackageManifest>(File.ReadAllText(manifestPath), CanonicalJson.ReadOptions);
        if (manifest is null)
        {
            errors.Add("Không thể parse manifest.json.");
            return (false, errors);
        }

        var verifiedHashes = new List<(string Path, string Sha)>();

        foreach (var shard in manifest.Shards)
        {
            var fullPath = Path.Combine(packDir, shard.Path);
            if (!File.Exists(fullPath))
            {
                errors.Add($"Thiếu tệp shard: {shard.Path}");
                continue;
            }

            var actualBytes = new FileInfo(fullPath).Length;
            if (actualBytes >= HardMaxShardBytes)
            {
                errors.Add($"Shard '{shard.Path}' vượt giới hạn 25 MiB ({actualBytes} bytes).");
            }
            if (actualBytes != shard.CompressedBytes)
            {
                errors.Add($"Kích thước nén shard '{shard.Path}' không khớp: manifest={shard.CompressedBytes}, thực tế={actualBytes}.");
            }

            var actualSha = TextNormalization.ComputeFileSha256(fullPath);
            if (!string.Equals(actualSha, shard.Sha256, StringComparison.OrdinalIgnoreCase))
            {
                errors.Add($"SHA-256 shard '{shard.Path}' không khớp: manifest={shard.Sha256}, thực tế={actualSha}.");
            }
            verifiedHashes.Add((shard.Path, actualSha));

            // Verify GZip decompression integrity, uncompressed size, JSON validity & record count
            try
            {
                using var fs = File.OpenRead(fullPath);
                using var gz = new GZipStream(fs, CompressionMode.Decompress);
                using var ms = new MemoryStream();
                gz.CopyTo(ms);
                var uncompressed = ms.ToArray();

                if (uncompressed.Length != shard.UncompressedBytes)
                {
                    errors.Add($"Kích thước giải nén shard '{shard.Path}' không khớp: manifest={shard.UncompressedBytes}, thực tế={uncompressed.Length}.");
                }

                using var doc = JsonDocument.Parse(uncompressed);
                var actualCount = doc.RootElement.ValueKind switch
                {
                    JsonValueKind.Array => doc.RootElement.GetArrayLength(),
                    JsonValueKind.Object => doc.RootElement.EnumerateObject().Count(),
                    _ => -1
                };
                if (actualCount != shard.RecordCount)
                {
                    errors.Add($"Số bản ghi shard '{shard.Path}' không khớp: manifest={shard.RecordCount}, thực tế={actualCount}.");
                }
            }
            catch (Exception ex)
            {
                errors.Add($"Lỗi giải nén GZip/JSON shard '{shard.Path}': {ex.Message}");
            }
        }

        // Verify canonical content checksum across all shards
        var shardHashConcat = string.Join("\n", verifiedHashes
            .OrderBy(x => x.Path, StringComparer.Ordinal)
            .Select(x => $"{x.Path}:{x.Sha}"));
        var actualCanonicalSha = TextNormalization.ComputeSha256Hex(Encoding.UTF8.GetBytes(shardHashConcat));
        if (!string.Equals(actualCanonicalSha, manifest.CanonicalContentSha256, StringComparison.OrdinalIgnoreCase))
        {
            errors.Add($"CanonicalContentSha256 không khớp: manifest={manifest.CanonicalContentSha256}, thực tế={actualCanonicalSha}.");
        }

        return (errors.Count == 0, errors);
    }

    private List<ShardDescriptor> WriteChunkedShards<T>(string packDir, string kind, List<T> records, bool dryRun)
    {
        var shards = new List<ShardDescriptor>();
        var currentBatch = new List<T>();
        long approxBytes = 2; // "[]"
        var chunkIdx = 0;

        foreach (var rec in records)
        {
            var recBytes = Encoding.UTF8.GetByteCount(JsonSerializer.Serialize(rec, CanonicalJson.CompactOptions)) + 1;
            if (currentBatch.Count > 0 && approxBytes + recBytes > TargetMaxUncompressedShardBytes)
            {
                chunkIdx++;
                var relPath = $"shards/{kind}-{chunkIdx:D4}.json.gz";
                shards.Add(WriteSingleShard(packDir, $"{kind}-{chunkIdx:D4}", kind, relPath, currentBatch, currentBatch.Count, dryRun));
                currentBatch = [];
                approxBytes = 2;
            }
            currentBatch.Add(rec);
            approxBytes += recBytes;
        }

        if (currentBatch.Count > 0)
        {
            chunkIdx++;
            var relPath = $"shards/{kind}-{chunkIdx:D4}.json.gz";
            shards.Add(WriteSingleShard(packDir, $"{kind}-{chunkIdx:D4}", kind, relPath, currentBatch, currentBatch.Count, dryRun));
        }

        return shards;
    }

    private static ShardDescriptor WriteSingleShard<T>(
        string packDir,
        string id,
        string kind,
        string relativePath,
        T payload,
        int recordCount,
        bool dryRun)
    {
        var jsonBytes = JsonSerializer.SerializeToUtf8Bytes(payload, CanonicalJson.CompactOptions);
        var gzipBytes = CompressDeterministicGzip(jsonBytes);
        var sha = TextNormalization.ComputeSha256Hex(gzipBytes);

        if (!dryRun)
        {
            WriteFileAtomic(Path.Combine(packDir, relativePath), gzipBytes);
        }

        return new ShardDescriptor
        {
            Id = id,
            Kind = kind,
            Path = relativePath,
            Encoding = "gzip+json",
            CompressedBytes = gzipBytes.Length,
            UncompressedBytes = jsonBytes.Length,
            Sha256 = sha,
            RecordCount = recordCount
        };
    }

    private static byte[] CompressDeterministicGzip(byte[] uncompressed)
    {
        using var ms = new MemoryStream();
        using (var gz = new GZipStream(ms, CompressionLevel.Optimal, leaveOpen: true))
        {
            gz.Write(uncompressed, 0, uncompressed.Length);
        }
        var bytes = ms.ToArray();
        // Zero GZIP header MTIME (bytes 4..7) and normalize OS byte (byte 9 = 0x03 Unix) for 100% deterministic output
        if (bytes.Length >= 10)
        {
            bytes[4] = 0;
            bytes[5] = 0;
            bytes[6] = 0;
            bytes[7] = 0;
            bytes[9] = 0x03;
        }
        return bytes;
    }

    private static void WriteFileAtomic(string destinationPath, byte[] bytes)
    {
        var dir = Path.GetDirectoryName(destinationPath);
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }
        var tempPath = destinationPath + ".tmp." + Guid.NewGuid().ToString("N")[..8];
        try
        {
            File.WriteAllBytes(tempPath, bytes);
            File.Move(tempPath, destinationPath, overwrite: true);
        }
        catch
        {
            if (File.Exists(tempPath)) File.Delete(tempPath);
            throw;
        }
    }

    private static SortedDictionary<string, List<string>> BuildExactIndex(List<LexemeRecord> lexemes)
    {
        var index = new SortedDictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var lex in lexemes)
        {
            AddToIndex(index, lex.LemmaNfc, lex.LexemeId);
            if (!string.Equals(lex.SearchCasefold, lex.LemmaNfc, StringComparison.Ordinal))
            {
                AddToIndex(index, lex.SearchCasefold, lex.LexemeId);
            }
            if (!string.Equals(lex.SearchUmlautFold, lex.SearchCasefold, StringComparison.Ordinal))
            {
                AddToIndex(index, lex.SearchUmlautFold, lex.LexemeId);
            }
        }
        return index;
    }

    private static SortedDictionary<string, List<string>> BuildPrefixIndex(List<LexemeRecord> lexemes)
    {
        var index = new SortedDictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var lex in lexemes)
        {
            var key = lex.SearchCasefold;
            var maxLen = Math.Min(3, key.Length);
            for (var len = 1; len <= maxLen; len++)
            {
                AddToIndex(index, key[..len], lex.LexemeId);
            }
        }
        return index;
    }

    private static SortedDictionary<string, List<FormIndexEntry>> BuildFormIndex(List<FormRecord> forms)
    {
        var index = new SortedDictionary<string, List<FormIndexEntry>>(StringComparer.Ordinal);
        var ordered = forms
            .OrderBy(x => x.FormNfc, StringComparer.Ordinal)
            .ThenBy(x => x.LexemeId, StringComparer.Ordinal)
            .ThenBy(x => x.Rank)
            .ThenBy(x => x.SourceId, StringComparer.Ordinal);

        foreach (var f in ordered)
        {
            var entry = new FormIndexEntry
            {
                LexemeId = f.LexemeId,
                FormNfc = f.FormNfc,
                Features = f.Features,
                SourceId = f.SourceId,
                Rank = f.Rank
            };

            AddFormEntry(index, f.FormNfc, entry);
            if (!string.Equals(f.SearchCasefold, f.FormNfc, StringComparison.Ordinal))
            {
                AddFormEntry(index, f.SearchCasefold, entry);
            }
        }
        return index;
    }

    private static void AddFormEntry(SortedDictionary<string, List<FormIndexEntry>> index, string key, FormIndexEntry entry)
    {
        if (!index.TryGetValue(key, out var list))
        {
            list = [];
            index[key] = list;
        }
        var exists = list.Any(e =>
            string.Equals(e.LexemeId, entry.LexemeId, StringComparison.Ordinal) &&
            string.Equals(e.SourceId, entry.SourceId, StringComparison.Ordinal) &&
            e.Rank == entry.Rank &&
            e.Features.SequenceEqual(entry.Features, StringComparer.Ordinal));
        if (!exists)
        {
            list.Add(entry);
        }
    }

    private static SortedDictionary<string, List<string>> BuildVietnameseReverseIndex(List<LexemeRecord> lexemes)
    {
        var index = new SortedDictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var lex in lexemes)
        {
            foreach (var sense in lex.Senses)
            {
                foreach (var g in sense.Glosses.Where(x => string.Equals(x.Language, "vi", StringComparison.OrdinalIgnoreCase)))
                {
                    var tokens = g.Text
                        .Split([' ', ',', ';', '.', '(', ')', '/', ':', '!', '?'], StringSplitOptions.RemoveEmptyEntries);
                    foreach (var tok in tokens)
                    {
                        var norm = TextNormalization.ToCasefold(tok);
                        if (norm.Length >= 2)
                        {
                            AddToIndex(index, norm, lex.LexemeId);
                        }
                    }
                }
            }
        }
        return index;
    }

    private static void AddToIndex(SortedDictionary<string, List<string>> index, string key, string value)
    {
        if (!index.TryGetValue(key, out var list))
        {
            list = [];
            index[key] = list;
        }
        if (!list.Contains(value, StringComparer.Ordinal))
        {
            list.Add(value);
        }
    }

    private static string RenderLicenseNotices(PackageManifest manifest)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"# Thông báo bản quyền và ghi công · {manifest.LicenseGroup}");
        sb.AppendLine();
        sb.AppendLine($"- Phiên bản bộ dữ liệu: `{manifest.DatasetVersion}`");
        sb.AppendLine($"- Canonical Content SHA-256: `{manifest.CanonicalContentSha256}`");
        sb.AppendLine();
        foreach (var src in manifest.Sources)
        {
            sb.AppendLine($"## {src.SourceId} · {src.Name}");
            sb.AppendLine($"- Giấy phép: {src.License}");
            sb.AppendLine($"- Ghi công: {src.Attribution}");
            sb.AppendLine($"- Nghĩa vụ: {src.Obligations}");
            sb.AppendLine();
        }
        return sb.ToString();
    }
}
