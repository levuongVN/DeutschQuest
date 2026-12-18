using DeutschQuest.DataProcessor.Adapters;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Storage;

namespace DeutschQuest.DataProcessor.Services;

public sealed record ImportSummary
{
    public required string SourceId { get; init; }
    public required string SnapshotSha256 { get; init; }
    public required long RawRows { get; init; }
    public required long DeRows { get; init; }
    public required long LexemesUpserted { get; init; }
    public required long SensesUpserted { get; init; }
    public required long FormsUpserted { get; init; }
    public required long SentencePairsUpserted { get; init; }
    public required long RejectCount { get; init; }
    public required bool DryRun { get; init; }
}

public sealed record ValidationReport
{
    public required bool Passed { get; init; }
    public required string IntegrityCheck { get; init; }
    public required int ForeignKeyErrors { get; init; }
    public required long Lexemes { get; init; }
    public required long Senses { get; init; }
    public required long Forms { get; init; }
    public required long SentencePairs { get; init; }
    public required long Rejects { get; init; }
    public required long Conflicts { get; init; }
    public required List<string> Errors { get; init; }
}

public sealed class PipelineService
{
    private readonly JsonlAdapter _jsonl = new();
    private readonly TatoebaAdapter _tatoeba = new();

    public async Task<ImportSummary> ImportSourceAsync(
        SourceDescriptor source,
        string inputPath,
        StagingDatabase staging,
        bool dryRun = false,
        bool allowInternalReference = false,
        CancellationToken ct = default)
    {
        if (source.PermissionStatus == PermissionStatus.BlockedRedistribution)
        {
            throw new UnauthorizedAccessException(
                $"Từ chối import nguồn {source.Id}: trạng thái bản quyền là BlockedRedistribution (thiếu giấy phép corpus).");
        }
        if (source.PermissionStatus == PermissionStatus.ReferenceOnly)
        {
            throw new UnauthorizedAccessException(
                $"Từ chối import nguồn {source.Id}: chỉ dùng để tham chiếu trình độ (ReferenceOnly).");
        }
        if (!source.PublicExportAllowed && !allowInternalReference)
        {
            throw new UnauthorizedAccessException(
                $"Nguồn {source.Id} ({source.PermissionStatus}) không được phép xuất công khai. Bật --allow-internal chỉ khi đối chiếu nội bộ.");
        }

        var sha = TextNormalization.ComputeFileSha256(inputPath);
        var fileBytes = new FileInfo(inputPath).Length;

        if (string.Equals(source.Format, "tatoeba-bz2", StringComparison.OrdinalIgnoreCase))
        {
            return ImportTatoeba(source, inputPath, sha, fileBytes, staging, dryRun);
        }

        if (source.Format is "jsonl" or "jsonl.gz")
        {
            return await ImportWiktionaryJsonlAsync(source, inputPath, sha, fileBytes, staging, dryRun, ct);
        }

        throw new NotSupportedException($"Định dạng nguồn '{source.Format}' chưa hỗ trợ import vào staging công khai.");
    }

    private ImportSummary ImportTatoeba(
        SourceDescriptor source,
        string linksPath,
        string sha,
        long fileBytes,
        StagingDatabase staging,
        bool dryRun)
    {
        var dir = Path.GetDirectoryName(Path.GetFullPath(linksPath))!;
        var viePath = Path.Combine(dir, "vie_sentences_detailed.tsv.bz2");
        var deuPath = Path.Combine(dir, "deu_sentences_detailed.tsv.bz2");

        var audit = _tatoeba.ReadAndJoinPairs(linksPath, viePath, deuPath, source.License, source.LicenseGroup);

        if (!dryRun)
        {
            using var tx = staging.BeginTransaction();
            foreach (var pair in audit.ValidNamedPairs)
            {
                staging.UpsertSentencePair(tx, pair);
            }
            foreach (var rej in audit.Rejects)
            {
                staging.UpsertReject(tx, rej);
            }
            staging.UpsertRun(tx, source.Id, sha, fileBytes, source.LicenseGroup, source.PublicExportAllowed,
                audit.DirectLinks, audit.JoinedPairs, audit.Rejects.Count, "IMPORTED");
            tx.Commit();
        }

        return new ImportSummary
        {
            SourceId = source.Id,
            SnapshotSha256 = sha,
            RawRows = audit.DirectLinks,
            DeRows = audit.JoinedPairs,
            LexemesUpserted = 0,
            SensesUpserted = 0,
            FormsUpserted = 0,
            SentencePairsUpserted = audit.ValidNamedPairs.Count,
            RejectCount = audit.Rejects.Count,
            DryRun = dryRun
        };
    }

    private async Task<ImportSummary> ImportWiktionaryJsonlAsync(
        SourceDescriptor source,
        string inputPath,
        string sha,
        long fileBytes,
        StagingDatabase staging,
        bool dryRun,
        CancellationToken ct)
    {
        long rawRows = 0, deRows = 0, lexemesCount = 0, sensesCount = 0, formsCount = 0;
        var rejects = new List<RejectRecord>();

        // Track homograph counter per (lemmaNfc, pos) within this source snapshot so e.g. Bank#1 and Bank#2 stay distinct!
        var homographCounters = new Dictionary<(string Lemma, string Pos), int>();
        var pendingLexemes = new List<LexemeRecord>();
        var pendingForms = new List<FormRecord>();

        await foreach (var raw in _jsonl.StreamEntriesAsync(
            inputPath,
            source.Id,
            onReject: r => rejects.Add(r),
            ct: ct))
        {
            rawRows++;
            if (!string.Equals(raw.LangCode, "de", StringComparison.Ordinal))
            {
                continue;
            }
            deRows++;

            var lemmaNfc = TextNormalization.ToNfc(raw.Word);
            var pos = TextNormalization.ToNfc(raw.Pos).ToLowerInvariant();
            var homKey = (lemmaNfc, pos);
            homographCounters.TryGetValue(homKey, out var nextHom);
            nextHom++;
            homographCounters[homKey] = nextHom;

            var lexemeId = TextNormalization.ComputeLexemeId("de", lemmaNfc, pos, nextHom, source.LicenseGroup);
            var srcRef = new SourceRef
            {
                SourceId = source.Id,
                SnapshotSha256 = sha,
                RecordLocator = raw.RecordLocator,
                Attribution = source.Attribution,
                License = source.License,
                LicenseGroup = source.LicenseGroup
            };

            var senses = new List<SenseRecord>();
            for (var i = 0; i < raw.Senses.Count; i++)
            {
                var rs = raw.Senses[i];
                var glossEntries = rs.Glosses.Select(g => new GlossEntry
                {
                    Language = raw.GlossLanguage,
                    Text = g,
                    ReviewStatus = ReviewStatus.Imported
                }).ToList();

                var glossStatus = DetermineGlossStatus(raw.GlossLanguage, glossEntries);
                var primaryKey = glossEntries.Count > 0 ? glossEntries[0].Text : $"empty:{i}";
                var senseId = TextNormalization.ComputeSenseId(lexemeId, i + 1, primaryKey);

                var examples = rs.Examples.Select(ex => new ExampleEntry
                {
                    GermanText = ex.Text,
                    TranslationText = ex.Translation,
                    TranslationLanguage = ex.Translation is null ? null : raw.GlossLanguage,
                    SourceId = source.Id,
                    License = source.License,
                    Attribution = source.Attribution
                }).ToList();

                senses.Add(new SenseRecord
                {
                    SenseId = senseId,
                    LexemeId = lexemeId,
                    SenseIndex = i + 1,
                    Glosses = glossEntries,
                    GlossStatus = glossStatus,
                    Examples = examples,
                    SourceRefs = [srcRef],
                    ReviewStatus = ReviewStatus.Imported
                });
            }

            var morph = ExtractMorphology(pos, raw.Forms);
            var lexeme = new LexemeRecord
            {
                LexemeId = lexemeId,
                LemmaDisplay = lemmaNfc,
                LemmaNfc = lemmaNfc,
                Language = "de",
                Pos = pos,
                HomographIndex = nextHom,
                SearchCasefold = TextNormalization.ToCasefold(lemmaNfc),
                SearchUmlautFold = TextNormalization.ToUmlautFold(lemmaNfc),
                LicenseGroup = source.LicenseGroup,
                Layer = "extended",
                Ipa = raw.Ipa,
                Morphology = morph,
                Senses = senses,
                SourceRefs = [srcRef],
                ReviewStatus = ReviewStatus.Imported
            };

            pendingLexemes.Add(lexeme);
            lexemesCount++;
            sensesCount += senses.Count;

            for (var fi = 0; fi < raw.Forms.Count; fi++)
            {
                var rf = raw.Forms[fi];
                var formNfc = TextNormalization.ToNfc(rf.Form);
                if (string.IsNullOrEmpty(formNfc)) continue;

                var features = rf.Tags.OrderBy(t => t, StringComparer.Ordinal).ToList();
                var formId = TextNormalization.ComputeFormId(lexemeId, formNfc, features);
                pendingForms.Add(new FormRecord
                {
                    FormId = formId,
                    LexemeId = lexemeId,
                    FormNfc = formNfc,
                    SearchCasefold = TextNormalization.ToCasefold(formNfc),
                    SearchUmlautFold = TextNormalization.ToUmlautFold(formNfc),
                    Features = features,
                    Rank = fi + 1,
                    SourceId = source.Id
                });
                formsCount++;
            }
        }

        if (!dryRun)
        {
            using var tx = staging.BeginTransaction();
            foreach (var lex in pendingLexemes)
            {
                staging.UpsertLexeme(tx, lex);
            }
            foreach (var frm in pendingForms)
            {
                staging.UpsertForm(tx, frm);
            }
            foreach (var rej in rejects)
            {
                staging.UpsertReject(tx, rej);
            }
            staging.UpsertRun(tx, source.Id, sha, fileBytes, source.LicenseGroup, source.PublicExportAllowed,
                rawRows, deRows, rejects.Count, "IMPORTED");
            tx.Commit();
        }

        return new ImportSummary
        {
            SourceId = source.Id,
            SnapshotSha256 = sha,
            RawRows = rawRows,
            DeRows = deRows,
            LexemesUpserted = lexemesCount,
            SensesUpserted = sensesCount,
            FormsUpserted = formsCount,
            SentencePairsUpserted = 0,
            RejectCount = rejects.Count,
            DryRun = dryRun
        };
    }

    public ValidationReport ValidateStaging(StagingDatabase staging, SourceRegistryDocument registry)
    {
        var stats = staging.GetStats();
        var errors = new List<string>();

        if (!string.Equals(stats.Integrity, "ok", StringComparison.OrdinalIgnoreCase))
        {
            errors.Add($"SQLite integrity_check thất bại: {stats.Integrity}");
        }
        if (stats.FkErrors > 0)
        {
            errors.Add($"Phát hiện {stats.FkErrors} lỗi khóa ngoại trong staging SQLite.");
        }

        var allowedGroups = registry.Sources
            .Where(s => s.PublicExportAllowed)
            .Select(s => s.LicenseGroup)
            .ToHashSet(StringComparer.Ordinal);

        foreach (var group in staging.GetDistinctLicenseGroups())
        {
            if (!allowedGroups.Contains(group))
            {
                errors.Add($"Phát hiện nhóm giấy phép '{group}' không được phép xuất công khai trong staging.");
            }
        }

        return new ValidationReport
        {
            Passed = errors.Count == 0,
            IntegrityCheck = stats.Integrity,
            ForeignKeyErrors = stats.FkErrors,
            Lexemes = stats.Lexemes,
            Senses = stats.Senses,
            Forms = stats.Forms,
            SentencePairs = stats.SentencePairs,
            Rejects = stats.Rejects,
            Conflicts = stats.Conflicts,
            Errors = errors
        };
    }

    private static GlossCoverageStatus DetermineGlossStatus(string glossLang, List<GlossEntry> glosses)
    {
        if (glosses.Count == 0) return GlossCoverageStatus.MissingVietnamese;
        return glossLang switch
        {
            "vi" => GlossCoverageStatus.Present,
            "en" => GlossCoverageStatus.EnglishFallbackOnly,
            "de" => GlossCoverageStatus.GermanDefinitionOnly,
            _ => GlossCoverageStatus.MissingVietnamese
        };
    }

    private static MorphologyInfo? ExtractMorphology(string pos, List<RawForm> forms)
    {
        if (forms.Count == 0) return null;

        var plurals = forms
            .Where(f => f.Tags.Any(t => t.Equals("plural", StringComparison.OrdinalIgnoreCase)) &&
                        !f.Tags.Any(t => t.Equals("genitive", StringComparison.OrdinalIgnoreCase) ||
                                         t.Equals("dative", StringComparison.OrdinalIgnoreCase)))
            .Select(f => f.Form)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(p => p, StringComparer.Ordinal)
            .ToList();

        var praet = forms.FirstOrDefault(f =>
            f.Tags.Any(t => t.Equals("past", StringComparison.OrdinalIgnoreCase) || t.Equals("preterite", StringComparison.OrdinalIgnoreCase)))?.Form;
        var partII = forms.FirstOrDefault(f =>
            f.Tags.Any(t => t.Equals("participle", StringComparison.OrdinalIgnoreCase)) &&
            f.Tags.Any(t => t.Equals("past", StringComparison.OrdinalIgnoreCase)))?.Form;
        var comp = forms.FirstOrDefault(f => f.Tags.Any(t => t.Equals("comparative", StringComparison.OrdinalIgnoreCase)))?.Form;
        var sup = forms.FirstOrDefault(f => f.Tags.Any(t => t.Equals("superlative", StringComparison.OrdinalIgnoreCase)))?.Form;

        if (plurals.Count == 0 && praet is null && partII is null && comp is null && sup is null)
        {
            return null;
        }

        return new MorphologyInfo
        {
            Plurals = plurals,
            Praeteritum = praet,
            PartizipII = partII,
            Comparative = comp,
            Superlative = sup
        };
    }
}
