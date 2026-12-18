using System.Text;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Services;
using DeutschQuest.DataProcessor.Storage;
using Xunit;

namespace DeutschQuest.DataProcessor.Tests;

public sealed class PipelineAndExportTests
{
    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "DeutschQuest.slnx")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Không tìm thấy repo root chứa DeutschQuest.slnx.");
    }

    [Fact]
    public async Task LicenseGate_BlocksRestrictedAndInternalSourcesByDefault()
    {
        var root = FindRepoRoot();
        var registry = SourceRegistryDocument.Load(Path.Combine(root, "content/registry/sources.json"));
        var dbPath = Path.Combine(Path.GetTempPath(), $"dq-lic-{Guid.NewGuid():N}.db");

        try
        {
            using var staging = new StagingDatabase(dbPath);
            var pipeline = new PipelineService();

            var s4 = registry.FindById("S4")!;
            var s5 = registry.FindById("S5")!;
            var s8 = registry.FindById("S8")!;

            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                pipeline.ImportSourceAsync(s4, Path.Combine(root, "data/raw/vn_de_dictionary.db"), staging));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                pipeline.ImportSourceAsync(s5, Path.Combine(root, "data/raw/DucViet.zip"), staging));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                pipeline.ImportSourceAsync(s8, Path.Combine(root, "content/registry/sources.json"), staging));
        }
        finally
        {
            if (File.Exists(dbPath)) File.Delete(dbPath);
        }
    }

    [Fact]
    [Trait("Category", "Fixture")]
    public async Task Pipeline_IdempotentRerunAndDeterministicExportChecksums()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"dq-pipe-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);

        try
        {
            var sampleJsonl = Path.Combine(tempDir, "sample.jsonl");
            await File.WriteAllTextAsync(sampleJsonl,
                "{\"word\":\"Bank\",\"lang_code\":\"de\",\"pos\":\"noun\",\"senses\":[{\"glosses\":[\"ngân hàng\"]}],\"forms\":[{\"form\":\"Banken\",\"tags\":[\"plural\"]}]}\n" +
                "{\"word\":\"Bank\",\"lang_code\":\"de\",\"pos\":\"noun\",\"senses\":[{\"glosses\":[\"ghế băng\"]}],\"forms\":[{\"form\":\"Bänke\",\"tags\":[\"plural\"]}]}\n" +
                "{\"word\":\"gehen\",\"lang_code\":\"de\",\"pos\":\"verb\",\"senses\":[{\"glosses\":[\"đi\"]}],\"forms\":[{\"form\":\"gegangen\",\"tags\":[\"participle\",\"past\"]}]}\n",
                Encoding.UTF8);

            var root = FindRepoRoot();
            var registry = SourceRegistryDocument.Load(Path.Combine(root, "content/registry/sources.json"));
            var s3 = registry.FindById("S3")!;

            var db1Path = Path.Combine(tempDir, "staging1.db");
            var db2Path = Path.Combine(tempDir, "staging2.db");
            var out1 = Path.Combine(tempDir, "pack1");
            var out2 = Path.Combine(tempDir, "pack2");

            var pipeline = new PipelineService();
            var exporter = new PackageExporter();

            // Run 1 (including duplicate rerun on same staging DB to verify idempotency)
            using (var st1 = new StagingDatabase(db1Path))
            {
                await pipeline.ImportSourceAsync(s3, sampleJsonl, st1, skipChecksumCheck: true, batchSize: 2);
                var statsAfterFirst = st1.GetStats();
                await pipeline.ImportSourceAsync(s3, sampleJsonl, st1, skipChecksumCheck: true, batchSize: 2);
                var statsAfterSecond = st1.GetStats();

                Assert.Equal(3, statsAfterFirst.Lexemes); // Bank#1, Bank#2, gehen
                Assert.Equal(statsAfterFirst.Lexemes, statsAfterSecond.Lexemes);
                Assert.Equal(statsAfterFirst.Senses, statsAfterSecond.Senses);
                Assert.Equal(statsAfterFirst.Forms, statsAfterSecond.Forms);
                Assert.Equal("ok", statsAfterSecond.Integrity);
                Assert.Equal(0, statsAfterSecond.FkErrors);

                var exp1 = exporter.ExportAllApprovedPacks(st1, registry, out1, "v0.1.0-test");
                Assert.Single(exp1.Manifests);

                // Run 2 on completely fresh staging DB
                using var st2 = new StagingDatabase(db2Path);
                await pipeline.ImportSourceAsync(s3, sampleJsonl, st2, skipChecksumCheck: true, batchSize: 2);
                var exp2 = exporter.ExportAllApprovedPacks(st2, registry, out2, "v0.1.0-test");

                // Canonical SHA-256 and every shard SHA-256 MUST be identical
                Assert.Equal(exp1.Manifests[0].CanonicalContentSha256, exp2.Manifests[0].CanonicalContentSha256);
                Assert.Equal(exp1.Manifests[0].Shards.Count, exp2.Manifests[0].Shards.Count);
                for (var i = 0; i < exp1.Manifests[0].Shards.Count; i++)
                {
                    Assert.Equal(exp1.Manifests[0].Shards[i].Sha256, exp2.Manifests[0].Shards[i].Sha256);
                }

                // Verify valid package passes, tampered shard fails
                var packDir = Path.Combine(out1, "v0.1.0-test", "cc-by-sa-wiktionary");
                var (validOk, okErrors) = PackageExporter.VerifyPackage(packDir);
                Assert.True(validOk, string.Join("; ", okErrors));

                var firstShardPath = Path.Combine(packDir, exp1.Manifests[0].Shards[0].Path);
                await File.AppendAllBytesAsync(firstShardPath, [0xFF]);
                var (validTampered, tamperErrors) = PackageExporter.VerifyPackage(packDir);
                Assert.False(validTampered);
                Assert.NotEmpty(tamperErrors);
            }
        }
        finally
        {
            if (Directory.Exists(tempDir)) Directory.Delete(tempDir, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "RealSnapshot")]
    public async Task RealSnapshots_AuditCountsMatchPhase0Profile()
    {
        var root = FindRepoRoot();
        var rawDir = Path.Combine(root, "data/raw");
        Assert.True(
            Directory.Exists(rawDir) && File.Exists(Path.Combine(rawDir, "vi.jsonl.gz")),
            "RealSnapshot test requires data/raw/ snapshots (never silently skip as PASS; filter with --filter Category=Fixture on CI without raw snapshots).");

        var registry = SourceRegistryDocument.Load(Path.Combine(root, "content/registry/sources.json"));
        var audit = new AuditService();
        var report = await audit.AuditAllAsync(registry, rawDir);

        // Verify exact match with Phase 0 reports/data-audit/profile.json!
        Assert.True(report.WiktionarySources.ContainsKey("S1"));
        Assert.Equal(205, report.WiktionarySources["S1"].DeRows);
        Assert.Equal(166, report.WiktionarySources["S1"].DistinctDeHeads);
        Assert.Equal(300, report.WiktionarySources["S1"].Senses);
        Assert.True(report.WiktionarySources["S1"].ChecksumMatchesRegistry);

        Assert.True(report.WiktionarySources.ContainsKey("S2"));
        Assert.Equal(95, report.WiktionarySources["S2"].TotalRows);
        Assert.Equal(48, report.WiktionarySources["S2"].DeRows);
        Assert.Equal(39, report.WiktionarySources["S2"].DistinctDeHeads);
        Assert.True(report.WiktionarySources["S2"].ChecksumMatchesRegistry);

        Assert.True(report.WiktionarySources.ContainsKey("S3"));
        Assert.Equal(425_353, report.WiktionarySources["S3"].TotalRows);
        Assert.Equal(1_813, report.WiktionarySources["S3"].DeRows);
        Assert.Equal(1_717, report.WiktionarySources["S3"].DistinctDeHeads);
        Assert.Equal(623, report.WiktionarySources["S3"].CandidateDeLemmas);
        Assert.True(report.WiktionarySources["S3"].ChecksumMatchesRegistry);

        Assert.NotNull(report.S4Vnme);
        Assert.Equal(54_153, report.S4Vnme!.TotalWords);
        Assert.Equal("ok", report.S4Vnme.IntegrityCheck);
        Assert.Equal(0, report.S4Vnme.ForeignKeyErrors);

        Assert.NotNull(report.S5StarDict);
        Assert.Equal(43_680, report.S5StarDict!.Entries);
        Assert.Equal(43_637, report.S5StarDict.DistinctHeads);
        Assert.Equal(42_252, report.S5StarDict.ExactHeadsInS4);
        Assert.True(report.S5StarDict.CrcValid);

        Assert.NotNull(report.S6Grundwortschatz);
        Assert.Equal(13_040, report.S6Grundwortschatz!.TotalWordRows);
        Assert.Equal(10_853, report.S6Grundwortschatz.DistinctNonEmptyLemmas);

        Assert.NotNull(report.S7Tatoeba);
        Assert.Equal(471, report.S7Tatoeba!.UniquePairs);
        Assert.Equal(470, report.S7Tatoeba.JoinedPairs);
        Assert.Equal(470, report.S7Tatoeba.BothNamedPairs);
        Assert.Single(report.S7Tatoeba.Rejects);
    }
}
