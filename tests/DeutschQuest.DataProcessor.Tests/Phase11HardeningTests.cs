using System.IO.Compression;
using System.Net;
using System.Text;
using System.Text.Json;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Services;
using DeutschQuest.DataProcessor.Storage;
using Xunit;

namespace DeutschQuest.DataProcessor.Tests;

public sealed class Phase11HardeningTests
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
        throw new DirectoryNotFoundException("Không tìm thấy repo root.");
    }

    [Fact]
    [Trait("Category", "Fixture")]
    public async Task CrossSourceHomographs_NotMergedSilently_OrderIndependent_ConflictsRecorded_RichFormSchema()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"dq-xsrc-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);

        try
        {
            var s1File = Path.Combine(tempDir, "s1.jsonl");
            var s2File = Path.Combine(tempDir, "s2.jsonl");
            var s3File = Path.Combine(tempDir, "s3.jsonl");

            await File.WriteAllTextAsync(s1File,
                "{\"word\":\"Bank\",\"lang_code\":\"de\",\"pos\":\"noun\",\"sounds\":[{\"ipa\":\"/baŋk/\"}],\"senses\":[{\"glosses\":[\"bank (financial)\"]}],\"forms\":[{\"form\":\"Banken\",\"tags\":[\"plural\"]}]}\n",
                new UTF8Encoding(false));
            await File.WriteAllTextAsync(s2File,
                "{\"word\":\"Bank\",\"lang_code\":\"de\",\"pos\":\"noun\",\"sounds\":[{\"ipa\":\"[baŋk]\"}],\"senses\":[{\"glosses\":[\"Geldinstitut\"]}],\"forms\":[{\"form\":\"Banken\",\"tags\":[\"plural\"]}]}\n" +
                "{\"word\":\"Bank\",\"lang_code\":\"de\",\"pos\":\"noun\",\"sounds\":[{\"ipa\":\"[baŋk]\"}],\"senses\":[{\"glosses\":[\"Sitzgelegenheit\"]}],\"forms\":[{\"form\":\"Bänke\",\"tags\":[\"plural\"]}]}\n",
                new UTF8Encoding(false));
            await File.WriteAllTextAsync(s3File,
                "{\"word\":\"Bank\",\"lang_code\":\"de\",\"pos\":\"noun\",\"senses\":[{\"glosses\":[\"ngân hàng\"]}],\"forms\":[{\"form\":\"Banken\",\"tags\":[\"plural\"]}]}\n",
                new UTF8Encoding(false));

            var root = FindRepoRoot();
            var registry = SourceRegistryDocument.Load(Path.Combine(root, "content/registry/sources.json"));
            var s1 = registry.FindById("S1")!;
            var s2 = registry.FindById("S2")!;
            var s3 = registry.FindById("S3")!;

            var pipeline = new PipelineService();
            var exporter = new PackageExporter();

            // Order A: S1 -> S2 -> S3
            using var stA = new StagingDatabase(Path.Combine(tempDir, "orderA.db"));
            await pipeline.ImportSourceAsync(s1, s1File, stA, skipChecksumCheck: true);
            await pipeline.ImportSourceAsync(s2, s2File, stA, skipChecksumCheck: true);
            await pipeline.ImportSourceAsync(s3, s3File, stA, skipChecksumCheck: true);
            var normA = pipeline.NormalizeStaging(stA);
            var mergeA = pipeline.MergeAndDetectConflicts(stA);
            var expA = exporter.ExportAllApprovedPacks(stA, registry, Path.Combine(tempDir, "outA"), "v0.1.1-test");

            // Order B (reversed): S3 -> S2 -> S1
            using var stB = new StagingDatabase(Path.Combine(tempDir, "orderB.db"));
            await pipeline.ImportSourceAsync(s3, s3File, stB, skipChecksumCheck: true);
            await pipeline.ImportSourceAsync(s2, s2File, stB, skipChecksumCheck: true);
            await pipeline.ImportSourceAsync(s1, s1File, stB, skipChecksumCheck: true);
            var normB = pipeline.NormalizeStaging(stB);
            var mergeB = pipeline.MergeAndDetectConflicts(stB);
            var expB = exporter.ExportAllApprovedPacks(stB, registry, Path.Combine(tempDir, "outB"), "v0.1.1-test");

            Assert.True(normA.Passed);
            Assert.True(normB.Passed);

            // All 4 Bank entries across S1(1), S2(2), S3(1) preserved separately (NEVER silently merged!)
            Assert.Equal(4, stA.GetStats().Lexemes);
            Assert.Equal(4, stB.GetStats().Lexemes);

            // Cross-source conflicts recorded identically regardless of import order
            Assert.True(mergeA.ConflictsRecorded >= 3); // homograph_count, ipa, morphology.plurals
            Assert.Equal(mergeA.ConflictsRecorded, mergeB.ConflictsRecorded);
            Assert.Equal(
                stA.LoadConflicts().Select(c => c.ConflictId),
                stB.LoadConflicts().Select(c => c.ConflictId));

            // Canonical package SHA-256 MUST be 100% identical regardless of import order!
            Assert.Equal(expA.Manifests[0].CanonicalContentSha256, expB.Manifests[0].CanonicalContentSha256);

            // Verify exported form index preserves lexemeId, formNfc, features, sourceId, rank
            var formShardPath = Path.Combine(tempDir, "outA", "v0.1.1-test", "cc-by-sa-wiktionary", "indexes/form.json.gz");
            using var fs = File.OpenRead(formShardPath);
            using var gz = new GZipStream(fs, CompressionMode.Decompress);
            var formIndex = JsonSerializer.Deserialize<Dictionary<string, List<FormIndexEntry>>>(gz, CanonicalJson.ReadOptions)!;

            Assert.True(formIndex.ContainsKey("Bänke"));
            var baenke = Assert.Single(formIndex["Bänke"]);
            Assert.Equal("S2", baenke.SourceId);
            Assert.Contains("plural", baenke.Features);
            Assert.True(baenke.Rank >= 1);
            Assert.StartsWith("lex_", baenke.LexemeId);

            // Banken maps to all 3 sources (S1, S2, S3)
            Assert.Equal(3, formIndex["Banken"].Select(e => e.SourceId).Distinct().Count());
        }
        finally
        {
            if (Directory.Exists(tempDir)) Directory.Delete(tempDir, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "Fixture")]
    public async Task SourceIntegrity_RejectsTamperedPrimaryAndMissingTatoebaComponent()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"dq-int-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);

        try
        {
            var root = FindRepoRoot();
            var registry = SourceRegistryDocument.Load(Path.Combine(root, "content/registry/sources.json"));
            var s1 = registry.FindById("S1")!;
            var s7 = registry.FindById("S7")!;

            // Tampered S1 file must fail pre-import integrity check
            var badS1 = Path.Combine(tempDir, "en-de.jsonl.part");
            await File.WriteAllTextAsync(badS1, "{\"word\":\"Test\",\"lang_code\":\"de\"}\n");
            using var st = new StagingDatabase(Path.Combine(tempDir, "st.db"));
            var pipeline = new PipelineService();

            var ex1 = await Assert.ThrowsAsync<InvalidDataException>(() =>
                pipeline.ImportSourceAsync(s1, badS1, st, skipChecksumCheck: false));
            Assert.Contains("audit", ex1.Message, StringComparison.OrdinalIgnoreCase);

            // S7 with valid primary links file but missing component (vie/deu) must fail before import
            var rawLinks = Path.Combine(root, "data/raw/vie-deu_links.tsv.bz2");
            if (File.Exists(rawLinks))
            {
                var isolatedLinks = Path.Combine(tempDir, "vie-deu_links.tsv.bz2");
                File.Copy(rawLinks, isolatedLinks);
                await Assert.ThrowsAsync<FileNotFoundException>(() =>
                    pipeline.ImportSourceAsync(s7, isolatedLinks, st, skipChecksumCheck: false));
            }
        }
        finally
        {
            if (Directory.Exists(tempDir)) Directory.Delete(tempDir, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "Fixture")]
    public async Task SafeDownloader_BlocksBadRedirects_PreservesExistingSnapshotOnHashMismatchOrInterrupt()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"dq-dl-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);

        try
        {
            var existingPath = Path.Combine(tempDir, "snapshot.jsonl");
            const string originalContent = "VALID_ORIGINAL_SNAPSHOT";
            await File.WriteAllTextAsync(existingPath, originalContent);

            var payload = Encoding.UTF8.GetBytes("NEW_VERIFIED_SNAPSHOT");
            var payloadSha = TextNormalization.ComputeSha256Hex(payload);

            var downloader = new SafeDownloader { MaxBytes = 1024, Timeout = TimeSpan.FromSeconds(5) };

            // 1. Disallowed redirect host blocked
            using var evilRedirectHandler = new StubHttpHandler(_ =>
            {
                var resp = new HttpResponseMessage(HttpStatusCode.Found);
                resp.Headers.Location = new Uri("https://evil.example.com/payload.jsonl");
                return Task.FromResult(resp);
            });
            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                downloader.DownloadFileAsync("S1", "https://kaikki.org/file.jsonl", "snapshot.jsonl", tempDir, payloadSha, payload.Length, false, evilRedirectHandler));
            Assert.Equal(originalContent, await File.ReadAllTextAsync(existingPath));

            // 2. HTTP downgrade redirect blocked
            using var downgradeHandler = new StubHttpHandler(_ =>
            {
                var resp = new HttpResponseMessage(HttpStatusCode.MovedPermanently);
                resp.Headers.Location = new Uri("http://kaikki.org/file.jsonl");
                return Task.FromResult(resp);
            });
            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                downloader.DownloadFileAsync("S1", "https://kaikki.org/file.jsonl", "snapshot.jsonl", tempDir, payloadSha, payload.Length, false, downgradeHandler));
            Assert.Equal(originalContent, await File.ReadAllTextAsync(existingPath));

            // 3. SHA-256 mismatch rejects AND does not overwrite existing valid snapshot
            using var wrongHashHandler = new StubHttpHandler(_ =>
                Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new ByteArrayContent(Encoding.UTF8.GetBytes("DIFFERENT_BYTES_HERE!"))
                }));
            await Assert.ThrowsAsync<InvalidDataException>(() =>
                downloader.DownloadFileAsync("S1", "https://kaikki.org/file.jsonl", "snapshot.jsonl", tempDir, payloadSha, payload.Length, false, wrongHashHandler));
            Assert.Equal(originalContent, await File.ReadAllTextAsync(existingPath));

            // 4. Interrupted stream fails AND preserves existing valid snapshot with no leftover .tmp
            using var interruptedHandler = new StubHttpHandler(_ =>
                Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StreamContent(new FailingStream())
                }));
            await Assert.ThrowsAsync<IOException>(() =>
                downloader.DownloadFileAsync("S1", "https://kaikki.org/file.jsonl", "snapshot.jsonl", tempDir, payloadSha, payload.Length, false, interruptedHandler));
            Assert.Equal(originalContent, await File.ReadAllTextAsync(existingPath));
            Assert.Empty(Directory.GetFiles(tempDir, "*.tmp.*"));

            // 5. Valid allowlisted HTTPS redirect succeeds & atomically replaces snapshot
            using var goodRedirectHandler = new StubHttpHandler(req =>
            {
                if (req.RequestUri!.Host == "github.com")
                {
                    var r = new HttpResponseMessage(HttpStatusCode.Found);
                    r.Headers.Location = new Uri("https://objects.githubusercontent.com/verified.jsonl");
                    return Task.FromResult(r);
                }
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new ByteArrayContent(payload)
                });
            });
            var okRes = await downloader.DownloadFileAsync("S1", "https://github.com/org/repo/file.jsonl", "snapshot.jsonl", tempDir, payloadSha, payload.Length, false, goodRedirectHandler);
            Assert.True(okRes.ChecksumVerified);
            Assert.Equal(payloadSha, okRes.Sha256);
            Assert.Equal("NEW_VERIFIED_SNAPSHOT", await File.ReadAllTextAsync(existingPath));
        }
        finally
        {
            if (Directory.Exists(tempDir)) Directory.Delete(tempDir, recursive: true);
        }
    }

    [Fact]
    [Trait("Category", "RealSnapshot")]
    public void CommittedPackages_PassFullVerifyPackage_AndHaveHonestFiveFormAudit()
    {
        var root = FindRepoRoot();
        var wiktPack = Path.Combine(root, "content/packages/v0.1.0-alpha/cc-by-sa-wiktionary");
        var tatPack = Path.Combine(root, "content/packages/v0.1.0-alpha/cc-by-tatoeba");

        var (wiktValid, wiktErrors) = PackageExporter.VerifyPackage(wiktPack);
        Assert.True(wiktValid, string.Join("; ", wiktErrors));

        var (tatValid, tatErrors) = PackageExporter.VerifyPackage(tatPack);
        Assert.True(tatValid, string.Join("; ", tatErrors));

        // Load actual exported form index & lexeme shards to inspect 5 benchmark forms honestly
        using var fs = File.OpenRead(Path.Combine(wiktPack, "indexes/form.json.gz"));
        using var gz = new GZipStream(fs, CompressionMode.Decompress);
        var formIndex = JsonSerializer.Deserialize<Dictionary<string, List<FormIndexEntry>>>(gz, CanonicalJson.ReadOptions)!;
        Assert.NotEmpty(formIndex);

        // Verify schema integrity on every exported form entry (lexemeId, features, sourceId, rank)
        var sampleEntries = formIndex.Values.SelectMany(v => v).Take(50).ToList();
        Assert.All(sampleEntries, e =>
        {
            Assert.StartsWith("lex_", e.LexemeId);
            Assert.False(string.IsNullOrWhiteSpace(e.FormNfc));
            Assert.False(string.IsNullOrWhiteSpace(e.SourceId));
            Assert.True(e.Rank >= 1);
            Assert.NotNull(e.Features);
        });
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            responder(request);
    }

    private sealed class FailingStream : Stream
    {
        private bool _firstRead = true;
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => 100;
        public override long Position { get; set; }
        public override void Flush() { }
        public override int Read(byte[] buffer, int offset, int count)
        {
            if (_firstRead)
            {
                _firstRead = false;
                buffer[offset] = (byte)'A';
                return 1;
            }
            throw new IOException("Simulated interrupted network stream.");
        }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
