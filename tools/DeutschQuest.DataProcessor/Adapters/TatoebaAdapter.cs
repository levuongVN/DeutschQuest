using System.Text;
using System.Text.Json.Serialization;
using SharpCompress.Compressors;
using SharpCompress.Compressors.BZip2;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Adapters;

public sealed record TatoebaAuditResult
{
    public required long DeuSentenceRows { get; init; }
    public required long VieSentenceRows { get; init; }
    public required int DirectLinks { get; init; }
    public required int UniquePairs { get; init; }
    public required int JoinedPairs { get; init; }
    public required int BothNamedPairs { get; init; }
    [JsonIgnore]
    public List<SentencePairRecord> ValidNamedPairs { get; init; } = [];
    public required List<RejectRecord> Rejects { get; init; }
}

public sealed class TatoebaAdapter
{
    public TatoebaAuditResult ReadAndJoinPairs(
        string linksBz2Path,
        string vieDetailedBz2Path,
        string deuDetailedBz2Path,
        string license = "CC BY 2.0 FR",
        string licenseGroup = "cc-by-tatoeba")
    {
        var rawPairs = new List<(string ViId, string DeId)>();
        var uniquePairs = new HashSet<(string ViId, string DeId)>();
        var viIds = new HashSet<string>(StringComparer.Ordinal);
        var deIds = new HashSet<string>(StringComparer.Ordinal);

        using (var reader = OpenBz2Reader(linksBz2Path))
        {
            string? line;
            while ((line = reader.ReadLine()) is not null)
            {
                var trimmed = line.Trim();
                if (string.IsNullOrEmpty(trimmed)) continue;
                var parts = trimmed.Split('\t');
                if (parts.Length < 2) continue;
                var pair = (parts[0], parts[1]);
                rawPairs.Add(pair);
                if (uniquePairs.Add(pair))
                {
                    viIds.Add(pair.Item1);
                    deIds.Add(pair.Item2);
                }
            }
        }

        var (vieRows, vieMap) = ReadDetailedSentences(vieDetailedBz2Path, "vie", viIds);
        var (deuRows, deuMap) = ReadDetailedSentences(deuDetailedBz2Path, "deu", deIds);

        var joined = 0;
        var bothNamed = 0;
        var validPairs = new List<SentencePairRecord>();
        var rejects = new List<RejectRecord>();

        foreach (var (viId, deId) in uniquePairs.OrderBy(p => p.DeId, StringComparer.Ordinal).ThenBy(p => p.ViId, StringComparer.Ordinal))
        {
            var hasVi = vieMap.TryGetValue(viId, out var vi);
            var hasDe = deuMap.TryGetValue(deId, out var de);

            if (!hasVi || !hasDe)
            {
                rejects.Add(new RejectRecord
                {
                    SourceId = "S7",
                    RecordLocator = $"link:{viId}-{deId}",
                    ReasonCode = "ORPHAN_TATOEBA_LINK",
                    Message = $"Liên kết Tatoeba thiếu câu đầu mút (vi={hasVi}, de={hasDe})."
                });
                continue;
            }

            joined++;
            var viNamed = !string.IsNullOrEmpty(vi.Owner) && vi.Owner != "\\N";
            var deNamed = !string.IsNullOrEmpty(de.Owner) && de.Owner != "\\N";

            if (!viNamed || !deNamed)
            {
                rejects.Add(new RejectRecord
                {
                    SourceId = "S7",
                    RecordLocator = $"link:{viId}-{deId}",
                    ReasonCode = "ANONYMOUS_TATOEBA_OWNER",
                    Message = "Thiếu tên tác giả để ghi công CC BY 2.0 FR."
                });
                continue;
            }

            bothNamed++;
            validPairs.Add(new SentencePairRecord
            {
                PairId = TextNormalization.ComputePairId(deId, viId),
                DeSentenceId = deId,
                DeText = de.Text,
                DeOwner = de.Owner,
                ViSentenceId = viId,
                ViText = vi.Text,
                ViOwner = vi.Owner,
                License = license,
                LicenseGroup = licenseGroup,
                Attribution = $"Tatoeba: de#{deId} by {de.Owner}, vi#{viId} by {vi.Owner} (https://tatoeba.org/en/sentences/show/{deId})",
                ReviewStatus = ReviewStatus.Imported
            });
        }

        return new TatoebaAuditResult
        {
            DeuSentenceRows = deuRows,
            VieSentenceRows = vieRows,
            DirectLinks = rawPairs.Count,
            UniquePairs = uniquePairs.Count,
            JoinedPairs = joined,
            BothNamedPairs = bothNamed,
            ValidNamedPairs = validPairs,
            Rejects = rejects
        };
    }

    private static (long RowCount, Dictionary<string, (string Text, string Owner)> Selected) ReadDetailedSentences(
        string bz2Path,
        string expectedLang,
        HashSet<string> neededIds)
    {
        long count = 0;
        var selected = new Dictionary<string, (string Text, string Owner)>(StringComparer.Ordinal);

        using var reader = OpenBz2Reader(bz2Path);
        string? line;
        while ((line = reader.ReadLine()) is not null)
        {
            var parts = line.Split('\t');
            if (parts.Length < 4) continue;
            var sid = parts[0];
            var code = parts[1];
            if (!string.Equals(code, expectedLang, StringComparison.Ordinal))
            {
                throw new InvalidDataException($"Mã ngôn ngữ không khớp trong {Path.GetFileName(bz2Path)}: mong đợi {expectedLang}, gặp {code}.");
            }
            count++;
            var text = TextNormalization.ToNfc(parts[2]);
            var owner = TextNormalization.ToNfc(parts[3]);
            if (neededIds.Contains(sid) && !string.IsNullOrEmpty(text))
            {
                selected[sid] = (text, owner);
            }
        }

        return (count, selected);
    }

    private static StreamReader OpenBz2Reader(string bz2Path)
    {
        var fs = File.OpenRead(bz2Path);
        var bz2 = BZip2Stream.Create(fs, CompressionMode.Decompress, decompressConcatenated: false);
        return new StreamReader(bz2, Encoding.UTF8);
    }
}
