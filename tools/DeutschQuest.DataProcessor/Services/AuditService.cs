using System.Text;
using DeutschQuest.DataProcessor.Adapters;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Services;

public sealed record JsonlSourceProfile
{
    public required string SourceId { get; init; }
    public required string FileName { get; init; }
    public required long Bytes { get; init; }
    public required string Sha256 { get; init; }
    public required bool ChecksumMatchesRegistry { get; init; }
    public required long TotalRows { get; init; }
    public required long DeRows { get; init; }
    public required long PartialTailExcluded { get; init; }
    public required long Senses { get; init; }
    public required long SensesWithGloss { get; init; }
    public required long RowsWithIpa { get; init; }
    public required long RowsWithExamples { get; init; }
    public required long FormRecords { get; init; }
    public required int DistinctDeHeads { get; init; }
    public required int CandidateDeLemmas { get; init; }
    public required int DistinctDeForms { get; init; }
    public required int RejectCount { get; init; }
    public required Dictionary<string, int> AlphaProbeGlossedSenses { get; init; }
}

public sealed record FullAuditReport
{
    public required string SchemaVersion { get; init; }
    public required Dictionary<string, JsonlSourceProfile> WiktionarySources { get; init; }
    public SqliteS4AuditResult? S4Vnme { get; init; }
    public StarDictAuditResult? S5StarDict { get; init; }
    public SqliteS6AuditResult? S6Grundwortschatz { get; init; }
    public TatoebaAuditResult? S7Tatoeba { get; init; }
}

public sealed class AuditService
{
    public static readonly string[] BilingualProbes =
        ["Schule", "Bank", "Schloss", "Maße", "Masse", "gegangen", "geholfen", "Bücher", "Kindern", "besser"];

    public static readonly string[] AlphaProbes =
        ["Hallo", "Name", "heißen", "kommen", "wohnen", "sprechen", "Deutsch", "lernen", "ich", "du"];

    private readonly JsonlAdapter _jsonl = new();
    private readonly SqliteAdapter _sqlite = new();
    private readonly StarDictAuditAdapter _stardict = new();
    private readonly TatoebaAdapter _tatoeba = new();

    public async Task<JsonlSourceProfile> AuditJsonlSourceAsync(
        SourceDescriptor source,
        string filePath,
        CancellationToken ct = default)
    {
        var fi = new FileInfo(filePath);
        var sha = TextNormalization.ComputeFileSha256(filePath);

        long totalRows = 0, deRows = 0, partialTail = 0, senses = 0, sensesWithGloss = 0;
        long rowsWithIpa = 0, rowsWithExamples = 0, formRecords = 0;
        var rejects = 0;

        var heads = new HashSet<string>(StringComparer.Ordinal);
        var lemmaHeads = new HashSet<string>(StringComparer.Ordinal);
        var forms = new HashSet<string>(StringComparer.Ordinal);
        var alpha = AlphaProbes.ToDictionary(p => p, _ => 0, StringComparer.Ordinal);

        await foreach (var entry in _jsonl.StreamEntriesAsync(
            filePath,
            source.Id,
            onReject: _ => rejects++,
            onPartialTailSkipped: n => partialTail += n,
            ct: ct))
        {
            totalRows++;
            if (!string.Equals(entry.LangCode, "de", StringComparison.Ordinal))
            {
                continue;
            }

            deRows++;
            heads.Add(entry.Word);

            if (entry.Senses.Any(s => !s.IsFormOf))
            {
                lemmaHeads.Add(entry.Word);
            }

            if (alpha.ContainsKey(entry.Word))
            {
                alpha[entry.Word] += entry.Senses.Count(s => s.Glosses.Count > 0);
            }

            senses += entry.Senses.Count;
            sensesWithGloss += entry.Senses.Count(s => s.Glosses.Count > 0);
            if (entry.Ipa.Count > 0) rowsWithIpa++;
            if (entry.Senses.Any(s => s.Examples.Count > 0)) rowsWithExamples++;

            formRecords += entry.Forms.Count;
            foreach (var f in entry.Forms)
            {
                if (!string.IsNullOrEmpty(f.Form))
                {
                    forms.Add(f.Form);
                }
            }
        }

        return new JsonlSourceProfile
        {
            SourceId = source.Id,
            FileName = source.FileName,
            Bytes = fi.Length,
            Sha256 = sha,
            ChecksumMatchesRegistry = string.IsNullOrEmpty(source.ExpectedSha256) ||
                string.Equals(sha, source.ExpectedSha256, StringComparison.OrdinalIgnoreCase),
            TotalRows = totalRows,
            DeRows = deRows,
            PartialTailExcluded = partialTail,
            Senses = senses,
            SensesWithGloss = sensesWithGloss,
            RowsWithIpa = rowsWithIpa,
            RowsWithExamples = rowsWithExamples,
            FormRecords = formRecords,
            DistinctDeHeads = heads.Count,
            CandidateDeLemmas = lemmaHeads.Count,
            DistinctDeForms = forms.Count,
            RejectCount = rejects,
            AlphaProbeGlossedSenses = alpha
        };
    }

    public async Task<FullAuditReport> AuditAllAsync(
        SourceRegistryDocument registry,
        string rawDir,
        string? filterSourceId = null,
        CancellationToken ct = default)
    {
        var wikt = new Dictionary<string, JsonlSourceProfile>(StringComparer.Ordinal);
        SqliteS4AuditResult? s4 = null;
        StarDictAuditResult? s5 = null;
        SqliteS6AuditResult? s6 = null;
        TatoebaAuditResult? s7 = null;

        bool Want(string id) => string.IsNullOrEmpty(filterSourceId) ||
            string.Equals(filterSourceId, id, StringComparison.OrdinalIgnoreCase);

        foreach (var id in new[] { "S1", "S2", "S3" })
        {
            if (!Want(id)) continue;
            var src = registry.FindById(id);
            if (src is null) continue;
            var path = Path.Combine(rawDir, src.FileName);
            if (File.Exists(path))
            {
                wikt[id] = await AuditJsonlSourceAsync(src, path, ct);
            }
        }

        if (Want("S4") || Want("S5"))
        {
            var s4Src = registry.FindById("S4");
            if (s4Src is not null)
            {
                var p4 = Path.Combine(rawDir, s4Src.FileName);
                if (File.Exists(p4))
                {
                    s4 = _sqlite.AuditVnmeDatabase(p4, BilingualProbes);
                }
            }
        }

        if (Want("S5"))
        {
            var s5Src = registry.FindById("S5");
            if (s5Src is not null)
            {
                var p5 = Path.Combine(rawDir, s5Src.FileName);
                if (File.Exists(p5))
                {
                    s5 = _stardict.AuditZip(p5, s4?.DucVietDeWords);
                }
            }
        }

        if (Want("S6"))
        {
            var s6Src = registry.FindById("S6");
            if (s6Src is not null)
            {
                var p6 = Path.Combine(rawDir, s6Src.FileName);
                if (File.Exists(p6))
                {
                    s6 = _sqlite.AuditGrundwortschatzDatabase(p6);
                }
            }
        }

        if (Want("S7"))
        {
            var links = Path.Combine(rawDir, "vie-deu_links.tsv.bz2");
            var vie = Path.Combine(rawDir, "vie_sentences_detailed.tsv.bz2");
            var deu = Path.Combine(rawDir, "deu_sentences_detailed.tsv.bz2");
            if (File.Exists(links) && File.Exists(vie) && File.Exists(deu))
            {
                s7 = _tatoeba.ReadAndJoinPairs(links, vie, deu);
            }
        }

        return new FullAuditReport
        {
            SchemaVersion = "1.0.0",
            WiktionarySources = wikt,
            S4Vnme = Want("S4") ? s4 : null,
            S5StarDict = s5,
            S6Grundwortschatz = s6,
            S7Tatoeba = s7
        };
    }

    public static string RenderMarkdown(FullAuditReport report)
    {
        var sb = new StringBuilder();
        sb.AppendLine("# Báo cáo kiểm toán dữ liệu · DeutschQuest.DataProcessor");
        sb.AppendLine();
        sb.AppendLine("| Nguồn | Tệp | Dòng tổng | Dòng DE | Headword DE | Lemma ứng viên | Senses | Gloss | Forms | SHA khớp |");
        sb.AppendLine("|---|---|---:|---:|---:|---:|---:|---:|---:|---|");

        foreach (var (_, p) in report.WiktionarySources.OrderBy(k => k.Key, StringComparer.Ordinal))
        {
            sb.AppendLine($"| {p.SourceId} | `{p.FileName}` | {p.TotalRows} | {p.DeRows} | {p.DistinctDeHeads} | {p.CandidateDeLemmas} | {p.Senses} | {p.SensesWithGloss} | {p.DistinctDeForms} | {(p.ChecksumMatchesRegistry ? "PASS" : "MISMATCH")} |");
        }

        if (report.S4Vnme is not null)
        {
            sb.AppendLine();
            sb.AppendLine($"- **S4 (vnme-data, internal-only):** words={report.S4Vnme.TotalWords}, integrity={report.S4Vnme.IntegrityCheck}, fk_errors={report.S4Vnme.ForeignKeyErrors}, missing_pos={report.S4Vnme.MissingPosCount}.");
        }
        if (report.S5StarDict is not null)
        {
            sb.AppendLine($"- **S5 (StarDict, BLOCKED export):** entries={report.S5StarDict.Entries}, distinct_heads={report.S5StarDict.DistinctHeads}, overlap_S4={report.S5StarDict.ExactHeadsInS4}, crc_valid={report.S5StarDict.CrcValid}.");
        }
        if (report.S6Grundwortschatz is not null)
        {
            sb.AppendLine($"- **S6 (Grundwortschatz, internal-only):** rows={report.S6Grundwortschatz.TotalWordRows}, distinct_lemmas={report.S6Grundwortschatz.DistinctNonEmptyLemmas}, with_article={report.S6Grundwortschatz.RowsWithArticle}.");
        }
        if (report.S7Tatoeba is not null)
        {
            sb.AppendLine($"- **S7 (Tatoeba, CC BY 2.0 FR):** unique_pairs={report.S7Tatoeba.UniquePairs}, joined={report.S7Tatoeba.JoinedPairs}, both_named={report.S7Tatoeba.BothNamedPairs}, rejects={report.S7Tatoeba.Rejects.Count}.");
        }

        return sb.ToString();
    }
}
