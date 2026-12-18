using System.Diagnostics;
using System.Text;
using DeutschQuest.DataProcessor.Adapters;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Storage;

namespace DeutschQuest.DataProcessor.Services;

public sealed record ImportSummary
{
    public required string SourceId { get; init; }
    public required string SnapshotSha256 { get; init; }
    public required long FileBytes { get; init; }
    public required bool ChecksumVerified { get; init; }
    public required long RawRows { get; init; }
    public required long DeRows { get; init; }
    public required long LexemesUpserted { get; init; }
    public required long SensesUpserted { get; init; }
    public required long FormsUpserted { get; init; }
    public required long SentencePairsUpserted { get; init; }
    public required long RejectCount { get; init; }
    public required int BatchCount { get; init; }
    public required long ElapsedMs { get; init; }
    public required long ManagedMemoryBytes { get; init; }
    public required bool DryRun { get; init; }
}

public sealed record NormalizeReport
{
    public required bool Passed { get; init; }
    public required long CheckedLexemes { get; init; }
    public required int NonNfcViolations { get; init; }
    public required int CasefoldViolations { get; init; }
    public required int UmlautFoldViolations { get; init; }
    public required List<string> Errors { get; init; }
}

public sealed record MergeReport
{
    public required int CrossSourceGroupsAnalyzed { get; init; }
    public required int ConflictsRecorded { get; init; }
    public required bool DryRun { get; init; }
    public required List<ConflictRecord> SampleConflicts { get; init; }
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
    public const int DefaultBatchSize = 250;

    private readonly JsonlAdapter _jsonl = new();
    private readonly TatoebaAdapter _tatoeba = new();

    /// <summary>
    /// Verifies expected byte size and SHA-256 of the primary snapshot and all declared component snapshots
    /// before importing. Throws InvalidDataException instructing a fresh audit on any mismatch.
    /// </summary>
    public static (string PrimarySha256, long PrimaryBytes, bool Verified) VerifySourceIntegrity(
        SourceDescriptor source,
        string inputPath,
        bool skipChecksumCheck = false)
    {
        if (!File.Exists(inputPath))
        {
            throw new FileNotFoundException($"Không tìm thấy tệp snapshot nguồn {source.Id}: '{inputPath}'.", inputPath);
        }

        var actualBytes = new FileInfo(inputPath).Length;
        var actualSha = TextNormalization.ComputeFileSha256(inputPath);

        if (skipChecksumCheck)
        {
            return (actualSha, actualBytes, false);
        }

        if (source.ExpectedBytes > 0 && actualBytes != source.ExpectedBytes)
        {
            throw new InvalidDataException(
                $"Snapshot nguồn {source.Id} ('{Path.GetFileName(inputPath)}') đã thay đổi kích thước: " +
                $"thực tế={actualBytes} bytes, kỳ vọng={source.ExpectedBytes} bytes. " +
                "Yêu cầu chạy `audit` mới và cập nhật registry trước khi import.");
        }

        if (!string.IsNullOrWhiteSpace(source.ExpectedSha256) &&
            !string.Equals(actualSha, source.ExpectedSha256, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidDataException(
                $"Snapshot nguồn {source.Id} ('{Path.GetFileName(inputPath)}') sai SHA-256: " +
                $"thực tế={actualSha}, kỳ vọng={source.ExpectedSha256}. " +
                "Yêu cầu chạy `audit` mới trước khi import.");
        }

        var dir = Path.GetDirectoryName(Path.GetFullPath(inputPath))!;
        foreach (var comp in source.Components)
        {
            var compPath = Path.Combine(dir, comp.FileName);
            if (!File.Exists(compPath))
            {
                throw new FileNotFoundException(
                    $"Thiếu tệp thành phần '{comp.FileName}' ({comp.Role}) của nguồn {source.Id} tại '{compPath}'.",
                    compPath);
            }

            var compBytes = new FileInfo(compPath).Length;
            if (comp.ExpectedBytes > 0 && compBytes != comp.ExpectedBytes)
            {
                throw new InvalidDataException(
                    $"Thành phần '{comp.FileName}' của nguồn {source.Id} sai kích thước: " +
                    $"thực tế={compBytes} bytes, kỳ vọng={comp.ExpectedBytes} bytes. Yêu cầu chạy `audit` mới.");
            }

            var compSha = TextNormalization.ComputeFileSha256(compPath);
            if (!string.IsNullOrWhiteSpace(comp.ExpectedSha256) &&
                !string.Equals(compSha, comp.ExpectedSha256, StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidDataException(
                    $"Thành phần '{comp.FileName}' của nguồn {source.Id} sai SHA-256: " +
                    $"thực tế={compSha}, kỳ vọng={comp.ExpectedSha256}. Yêu cầu chạy `audit` mới.");
            }
        }

        return (actualSha, actualBytes, !string.IsNullOrWhiteSpace(source.ExpectedSha256));
    }

    public async Task<ImportSummary> ImportSourceAsync(
        SourceDescriptor source,
        string inputPath,
        StagingDatabase staging,
        bool dryRun = false,
        bool allowInternalReference = false,
        bool skipChecksumCheck = false,
        int batchSize = DefaultBatchSize,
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

        var sw = Stopwatch.StartNew();
        var (sha, fileBytes, checksumVerified) = VerifySourceIntegrity(source, inputPath, skipChecksumCheck);

        if (string.Equals(source.Format, "tatoeba-bz2", StringComparison.OrdinalIgnoreCase))
        {
            return ImportTatoeba(source, inputPath, sha, fileBytes, checksumVerified, staging, dryRun, batchSize, sw);
        }

        if (source.Format is "jsonl" or "jsonl.gz")
        {
            return await ImportWiktionaryJsonlAsync(source, inputPath, sha, fileBytes, checksumVerified, staging, dryRun, batchSize, sw, ct);
        }

        throw new NotSupportedException($"Định dạng nguồn '{source.Format}' chưa hỗ trợ import vào staging công khai.");
    }

    private ImportSummary ImportTatoeba(
        SourceDescriptor source,
        string linksPath,
        string sha,
        long fileBytes,
        bool checksumVerified,
        StagingDatabase staging,
        bool dryRun,
        int batchSize,
        Stopwatch sw)
    {
        var dir = Path.GetDirectoryName(Path.GetFullPath(linksPath))!;
        var viePath = Path.Combine(dir, "vie_sentences_detailed.tsv.bz2");
        var deuPath = Path.Combine(dir, "deu_sentences_detailed.tsv.bz2");

        var audit = _tatoeba.ReadAndJoinPairs(linksPath, viePath, deuPath, source.License, source.LicenseGroup);
        var batches = 0;

        if (!dryRun)
        {
            for (var i = 0; i < audit.ValidNamedPairs.Count; i += batchSize)
            {
                using var tx = staging.BeginTransaction();
                var end = Math.Min(i + batchSize, audit.ValidNamedPairs.Count);
                for (var j = i; j < end; j++)
                {
                    staging.UpsertSentencePair(tx, audit.ValidNamedPairs[j]);
                }
                tx.Commit();
                batches++;
            }

            using var metaTx = staging.BeginTransaction();
            foreach (var rej in audit.Rejects)
            {
                staging.UpsertReject(metaTx, rej);
            }
            staging.UpsertRun(metaTx, source.Id, sha, fileBytes, source.LicenseGroup, source.PublicExportAllowed,
                audit.DirectLinks, audit.JoinedPairs, audit.Rejects.Count, "IMPORTED");
            metaTx.Commit();
        }

        sw.Stop();
        return new ImportSummary
        {
            SourceId = source.Id,
            SnapshotSha256 = sha,
            FileBytes = fileBytes,
            ChecksumVerified = checksumVerified,
            RawRows = audit.DirectLinks,
            DeRows = audit.JoinedPairs,
            LexemesUpserted = 0,
            SensesUpserted = 0,
            FormsUpserted = 0,
            SentencePairsUpserted = audit.ValidNamedPairs.Count,
            RejectCount = audit.Rejects.Count,
            BatchCount = batches,
            ElapsedMs = sw.ElapsedMilliseconds,
            ManagedMemoryBytes = GC.GetTotalMemory(forceFullCollection: false),
            DryRun = dryRun
        };
    }

    private async Task<ImportSummary> ImportWiktionaryJsonlAsync(
        SourceDescriptor source,
        string inputPath,
        string sha,
        long fileBytes,
        bool checksumVerified,
        StagingDatabase staging,
        bool dryRun,
        int batchSize,
        Stopwatch sw,
        CancellationToken ct)
    {
        long rawRows = 0, deRows = 0, lexemesCount = 0, sensesCount = 0, formsCount = 0, rejectCount = 0;
        var batchCount = 0;

        // Track homograph counter per (lemmaNfc, pos) within THIS source snapshot only
        var homographCounters = new Dictionary<(string Lemma, string Pos), int>();
        var batchLexemes = new List<LexemeRecord>(batchSize);
        var batchForms = new List<FormRecord>(batchSize * 4);
        var batchRejects = new List<RejectRecord>();

        void FlushBatch()
        {
            if (batchLexemes.Count == 0 && batchForms.Count == 0 && batchRejects.Count == 0)
            {
                return;
            }
            if (!dryRun)
            {
                using var tx = staging.BeginTransaction();
                foreach (var lex in batchLexemes)
                {
                    staging.UpsertLexeme(tx, lex);
                }
                foreach (var frm in batchForms)
                {
                    staging.UpsertForm(tx, frm);
                }
                foreach (var rej in batchRejects)
                {
                    staging.UpsertReject(tx, rej);
                }
                tx.Commit();
            }
            batchLexemes.Clear();
            batchForms.Clear();
            batchRejects.Clear();
            batchCount++;
        }

        await foreach (var raw in _jsonl.StreamEntriesAsync(
            inputPath,
            source.Id,
            onReject: r =>
            {
                batchRejects.Add(r);
                rejectCount++;
            },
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

            // Source-scoped LexemeId prevents silent cross-source overwrites/merges
            var lexemeId = TextNormalization.ComputeLexemeId("de", source.Id, lemmaNfc, pos, nextHom, source.LicenseGroup);
            var srcRef = new SourceRef
            {
                SourceId = source.Id,
                SnapshotSha256 = sha,
                RecordLocator = raw.RecordLocator,
                Attribution = source.Attribution,
                License = source.License,
                LicenseGroup = source.LicenseGroup
            };

            var senses = new List<SenseRecord>(raw.Senses.Count);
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
                SourceId = source.Id,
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

            batchLexemes.Add(lexeme);
            lexemesCount++;
            sensesCount += senses.Count;

            for (var fi = 0; fi < raw.Forms.Count; fi++)
            {
                var rf = raw.Forms[fi];
                var formNfc = TextNormalization.ToNfc(rf.Form);
                if (string.IsNullOrEmpty(formNfc)) continue;

                var features = rf.Tags.OrderBy(t => t, StringComparer.Ordinal).ToList();
                var formId = TextNormalization.ComputeFormId(lexemeId, formNfc, features);
                batchForms.Add(new FormRecord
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

            if (batchLexemes.Count >= batchSize)
            {
                FlushBatch();
            }
        }

        FlushBatch();

        if (!dryRun)
        {
            using var runTx = staging.BeginTransaction();
            staging.UpsertRun(runTx, source.Id, sha, fileBytes, source.LicenseGroup, source.PublicExportAllowed,
                rawRows, deRows, rejectCount, "IMPORTED");
            runTx.Commit();
        }

        sw.Stop();
        return new ImportSummary
        {
            SourceId = source.Id,
            SnapshotSha256 = sha,
            FileBytes = fileBytes,
            ChecksumVerified = checksumVerified,
            RawRows = rawRows,
            DeRows = deRows,
            LexemesUpserted = lexemesCount,
            SensesUpserted = sensesCount,
            FormsUpserted = formsCount,
            SentencePairsUpserted = 0,
            RejectCount = rejectCount,
            BatchCount = batchCount,
            ElapsedMs = sw.ElapsedMilliseconds,
            ManagedMemoryBytes = GC.GetTotalMemory(forceFullCollection: false),
            DryRun = dryRun
        };
    }

    /// <summary>
    /// Verifies that every staged lexeme strictly satisfies NFC, casefold and umlaut-fold invariants.
    /// </summary>
    public NormalizeReport NormalizeStaging(StagingDatabase staging)
    {
        var lexemes = staging.LoadAllLexemes();
        var nonNfc = 0;
        var badCasefold = 0;
        var badUmlaut = 0;
        var errors = new List<string>();

        foreach (var lex in lexemes)
        {
            if (!lex.LemmaNfc.IsNormalized(NormalizationForm.FormC))
            {
                nonNfc++;
                errors.Add($"Lexeme {lex.LexemeId} ('{lex.LemmaNfc}') không ở dạng Unicode NFC.");
            }
            if (!string.Equals(lex.SearchCasefold, TextNormalization.ToCasefold(lex.LemmaNfc), StringComparison.Ordinal))
            {
                badCasefold++;
                errors.Add($"Lexeme {lex.LexemeId} sai search_casefold.");
            }
            if (!string.Equals(lex.SearchUmlautFold, TextNormalization.ToUmlautFold(lex.LemmaNfc), StringComparison.Ordinal))
            {
                badUmlaut++;
                errors.Add($"Lexeme {lex.LexemeId} sai search_umlaut_fold.");
            }
        }

        return new NormalizeReport
        {
            Passed = errors.Count == 0,
            CheckedLexemes = lexemes.Count,
            NonNfcViolations = nonNfc,
            CasefoldViolations = badCasefold,
            UmlautFoldViolations = badUmlaut,
            Errors = errors
        };
    }

    /// <summary>
    /// Non-destructive cross-source merge analysis: keeps all source-scoped lexemes/senses/forms intact
    /// and deterministically records cross-source differences (IPA, plurals, homograph counts) in `conflicts`.
    /// Order-independent regardless of whether sources were imported S1->S2->S3 or S3->S2->S1.
    /// </summary>
    public MergeReport MergeAndDetectConflicts(StagingDatabase staging, bool dryRun = false)
    {
        var allLexemes = staging.LoadAllLexemes();
        var byLemmaPos = allLexemes
            .GroupBy(l => (l.LemmaNfc, l.Pos))
            .OrderBy(g => g.Key.LemmaNfc, StringComparer.Ordinal)
            .ThenBy(g => g.Key.Pos, StringComparer.Ordinal)
            .ToList();

        var conflicts = new List<ConflictRecord>();
        var crossSourceGroups = 0;

        foreach (var group in byLemmaPos)
        {
            var bySource = group
                .GroupBy(l => l.SourceId, StringComparer.Ordinal)
                .OrderBy(sg => sg.Key, StringComparer.Ordinal)
                .ToList();

            if (bySource.Count < 2)
            {
                continue;
            }
            crossSourceGroups++;

            for (var i = 0; i < bySource.Count; i++)
            {
                for (var j = i + 1; j < bySource.Count; j++)
                {
                    var srcA = bySource[i].Key;
                    var listA = bySource[i].ToList();
                    var srcB = bySource[j].Key;
                    var listB = bySource[j].ToList();

                    // 1. Homograph count divergence
                    if (listA.Count != listB.Count)
                    {
                        conflicts.Add(new ConflictRecord
                        {
                            ConflictId = TextNormalization.ComputeConflictId(group.Key.LemmaNfc, group.Key.Pos, "homograph_count", srcA, srcB),
                            LemmaNfc = group.Key.LemmaNfc,
                            Pos = group.Key.Pos,
                            Field = "homograph_count",
                            SourceA = srcA,
                            ValueA = $"{listA.Count} entries",
                            SourceB = srcB,
                            ValueB = $"{listB.Count} entries",
                            Resolution = "PRESERVED_SEPARATE_BY_SOURCE_ID"
                        });
                    }

                    // 2. IPA divergence when both sources provide IPA
                    var ipaA = string.Join(", ", listA.SelectMany(x => x.Ipa).Distinct(StringComparer.Ordinal).OrderBy(x => x, StringComparer.Ordinal));
                    var ipaB = string.Join(", ", listB.SelectMany(x => x.Ipa).Distinct(StringComparer.Ordinal).OrderBy(x => x, StringComparer.Ordinal));
                    if (!string.IsNullOrEmpty(ipaA) && !string.IsNullOrEmpty(ipaB) && !string.Equals(ipaA, ipaB, StringComparison.Ordinal))
                    {
                        conflicts.Add(new ConflictRecord
                        {
                            ConflictId = TextNormalization.ComputeConflictId(group.Key.LemmaNfc, group.Key.Pos, "ipa", srcA, srcB),
                            LemmaNfc = group.Key.LemmaNfc,
                            Pos = group.Key.Pos,
                            Field = "ipa",
                            SourceA = srcA,
                            ValueA = ipaA,
                            SourceB = srcB,
                            ValueB = ipaB,
                            Resolution = "RETAINED_BOTH_WITH_PROVENANCE"
                        });
                    }

                    // 3. Plural morphology divergence when both sources provide plurals
                    var plurA = string.Join(", ", listA.Where(x => x.Morphology is not null).SelectMany(x => x.Morphology!.Plurals).Distinct(StringComparer.Ordinal).OrderBy(x => x, StringComparer.Ordinal));
                    var plurB = string.Join(", ", listB.Where(x => x.Morphology is not null).SelectMany(x => x.Morphology!.Plurals).Distinct(StringComparer.Ordinal).OrderBy(x => x, StringComparer.Ordinal));
                    if (!string.IsNullOrEmpty(plurA) && !string.IsNullOrEmpty(plurB) && !string.Equals(plurA, plurB, StringComparison.Ordinal))
                    {
                        conflicts.Add(new ConflictRecord
                        {
                            ConflictId = TextNormalization.ComputeConflictId(group.Key.LemmaNfc, group.Key.Pos, "morphology.plurals", srcA, srcB),
                            LemmaNfc = group.Key.LemmaNfc,
                            Pos = group.Key.Pos,
                            Field = "morphology.plurals",
                            SourceA = srcA,
                            ValueA = plurA,
                            SourceB = srcB,
                            ValueB = plurB,
                            Resolution = "RETAINED_BOTH_PENDING_HUMAN_REVIEW"
                        });
                    }
                }
            }
        }

        conflicts = conflicts.OrderBy(c => c.ConflictId, StringComparer.Ordinal).ToList();

        if (!dryRun)
        {
            using var tx = staging.BeginTransaction();
            staging.ClearConflicts(tx);
            foreach (var c in conflicts)
            {
                staging.UpsertConflict(tx, c);
            }
            tx.Commit();
        }

        return new MergeReport
        {
            CrossSourceGroupsAnalyzed = crossSourceGroups,
            ConflictsRecorded = conflicts.Count,
            DryRun = dryRun,
            SampleConflicts = conflicts.Take(20).ToList()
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
