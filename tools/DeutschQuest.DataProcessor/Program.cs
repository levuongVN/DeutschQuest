using System.Text.Json;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Services;
using DeutschQuest.DataProcessor.Storage;

namespace DeutschQuest.DataProcessor;

public static class Program
{
    public static async Task<int> Main(string[] args)
    {
        using var cts = new CancellationTokenSource();
        Console.CancelKeyPress += (_, e) =>
        {
            e.Cancel = true;
            cts.Cancel();
        };

        if (args.Length == 0 || args[0] is "-h" or "--help" or "help")
        {
            PrintHelp();
            return 0;
        }

        try
        {
            var command = args[0].ToLowerInvariant();
            var options = ParseOptions(args[1..]);

            return command switch
            {
                "audit" => await RunAuditAsync(options, cts.Token),
                "download" => await RunDownloadAsync(options, cts.Token),
                "import" => await RunImportAsync(options, cts.Token),
                "normalize" => RunNormalize(options),
                "merge" => RunMerge(options),
                "validate" => RunValidate(options),
                "export" => RunExport(options),
                "verify-pack" => RunVerifyPack(options),
                "report" => RunReport(options),
                "content" => RunContentCommand(args[1..]),
                _ => UnknownCommand(command)
            };
        }
        catch (UnauthorizedAccessException ex)
        {
            Console.Error.WriteLine($"[LICENSE/POLICY BLOCKED] {ex.Message}");
            return 3;
        }
        catch (OperationCanceledException)
        {
            Console.Error.WriteLine("[CANCELLED] Đã hủy theo yêu cầu người dùng.");
            return 1;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[ERROR] {ex.Message}");
            return 1;
        }
    }

    private static async Task<int> RunAuditAsync(Dictionary<string, string> opts, CancellationToken ct)
    {
        var registryPath = GetOpt(opts, "registry", "content/registry/sources.json");
        var rawDir = GetOpt(opts, "raw-dir", "data/raw");
        var sourceId = opts.GetValueOrDefault("source");
        var format = GetOpt(opts, "format", "md");
        var outPath = opts.GetValueOrDefault("output");

        var registry = SourceRegistryDocument.Load(registryPath);
        var service = new AuditService();
        var report = await service.AuditAllAsync(registry, rawDir, sourceId, ct);

        var text = string.Equals(format, "json", StringComparison.OrdinalIgnoreCase)
            ? JsonSerializer.Serialize(report, CanonicalJson.PrettyOptions)
            : AuditService.RenderMarkdown(report);

        if (!string.IsNullOrEmpty(outPath))
        {
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(outPath))!);
            await File.WriteAllTextAsync(outPath, text, ct);
            Console.WriteLine($"Đã ghi báo cáo audit tại: {outPath}");
        }
        else
        {
            Console.WriteLine(text);
        }

        return 0;
    }

    private static async Task<int> RunDownloadAsync(Dictionary<string, string> opts, CancellationToken ct)
    {
        var registryPath = GetOpt(opts, "registry", "content/registry/sources.json");
        var sourceId = RequireOpt(opts, "source");
        var outDir = GetOpt(opts, "raw-dir", "data/raw");
        var dryRun = opts.ContainsKey("dry-run");

        var registry = SourceRegistryDocument.Load(registryPath);
        var source = registry.FindById(sourceId)
            ?? throw new ArgumentException($"Không tìm thấy nguồn '{sourceId}' trong registry.");

        var downloader = new SafeDownloader();
        var res = await downloader.DownloadAsync(source, outDir, dryRun, ct: ct);
        Console.WriteLine(JsonSerializer.Serialize(res, CanonicalJson.PrettyOptions));
        return 0;
    }

    private static async Task<int> RunImportAsync(Dictionary<string, string> opts, CancellationToken ct)
    {
        var registryPath = GetOpt(opts, "registry", "content/registry/sources.json");
        var sourceId = RequireOpt(opts, "source");
        var inputPath = RequireOpt(opts, "input");
        var stagingPath = GetOpt(opts, "staging", "data/staging/deutschquest.staging.db");
        var dryRun = opts.ContainsKey("dry-run");
        var allowInternal = opts.ContainsKey("allow-internal");
        var skipChecksum = opts.ContainsKey("skip-checksum-check");
        var batchSize = int.TryParse(GetOpt(opts, "batch-size", "250"), out var parsedBatch) && parsedBatch > 0
            ? parsedBatch
            : PipelineService.DefaultBatchSize;

        var registry = SourceRegistryDocument.Load(registryPath);
        var source = registry.FindById(sourceId)
            ?? throw new ArgumentException($"Không tìm thấy nguồn '{sourceId}' trong registry.");

        using var staging = new StagingDatabase(stagingPath);
        var pipeline = new PipelineService();
        var summary = await pipeline.ImportSourceAsync(
            source, inputPath, staging, dryRun, allowInternal, skipChecksum, batchSize, ct);
        Console.WriteLine(JsonSerializer.Serialize(summary, CanonicalJson.PrettyOptions));
        return 0;
    }

    private static int RunNormalize(Dictionary<string, string> opts)
    {
        var stagingPath = GetOpt(opts, "staging", "data/staging/deutschquest.staging.db");
        using var staging = new StagingDatabase(stagingPath);
        var pipeline = new PipelineService();
        var report = pipeline.NormalizeStaging(staging);
        Console.WriteLine(JsonSerializer.Serialize(report, CanonicalJson.PrettyOptions));
        return report.Passed ? 0 : 2;
    }

    private static int RunMerge(Dictionary<string, string> opts)
    {
        var stagingPath = GetOpt(opts, "staging", "data/staging/deutschquest.staging.db");
        var dryRun = opts.ContainsKey("dry-run");
        using var staging = new StagingDatabase(stagingPath);
        var pipeline = new PipelineService();
        var report = pipeline.MergeAndDetectConflicts(staging, dryRun);
        Console.WriteLine(JsonSerializer.Serialize(report, CanonicalJson.PrettyOptions));
        return 0;
    }

    private static int RunValidate(Dictionary<string, string> opts)
    {
        var registryPath = GetOpt(opts, "registry", "content/registry/sources.json");
        var stagingPath = GetOpt(opts, "staging", "data/staging/deutschquest.staging.db");

        var registry = SourceRegistryDocument.Load(registryPath);
        using var staging = new StagingDatabase(stagingPath);
        var pipeline = new PipelineService();
        var report = pipeline.ValidateStaging(staging, registry);
        Console.WriteLine(JsonSerializer.Serialize(report, CanonicalJson.PrettyOptions));
        return report.Passed ? 0 : 2;
    }

    private static int RunExport(Dictionary<string, string> opts)
    {
        var registryPath = GetOpt(opts, "registry", "content/registry/sources.json");
        var stagingPath = GetOpt(opts, "staging", "data/staging/deutschquest.staging.db");
        var datasetVersion = GetOpt(opts, "dataset-version", "v0.1.0-alpha");
        var outDir = GetOpt(opts, "output-dir", "data/staging/packages");
        var dryRun = opts.ContainsKey("dry-run");

        var registry = SourceRegistryDocument.Load(registryPath);
        using var staging = new StagingDatabase(stagingPath);
        var exporter = new PackageExporter();
        var result = exporter.ExportAllApprovedPacks(staging, registry, outDir, datasetVersion, dryRun);
        Console.WriteLine(JsonSerializer.Serialize(result, CanonicalJson.PrettyOptions));
        return 0;
    }

    private static int RunVerifyPack(Dictionary<string, string> opts)
    {
        var packDir = RequireOpt(opts, "pack-dir");
        var (valid, errors) = PackageExporter.VerifyPackage(packDir);
        Console.WriteLine(JsonSerializer.Serialize(new { packDir, valid, errors }, CanonicalJson.PrettyOptions));
        return valid ? 0 : 2;
    }

    private static int RunReport(Dictionary<string, string> opts)
    {
        var stagingPath = GetOpt(opts, "staging", "data/staging/deutschquest.staging.db");
        var format = GetOpt(opts, "format", "json");
        using var staging = new StagingDatabase(stagingPath);
        var stats = staging.GetStats();
        var rejects = staging.LoadRejects();
        var conflicts = staging.LoadConflicts();

        if (string.Equals(format, "md", StringComparison.OrdinalIgnoreCase))
        {
            Console.WriteLine($"# Báo cáo Staging · DeutschQuest.DataProcessor");
            Console.WriteLine($"- Lexemes: {stats.Lexemes}, Senses: {stats.Senses}, Forms: {stats.Forms}, SentencePairs: {stats.SentencePairs}");
            Console.WriteLine($"- Rejects: {stats.Rejects}, Conflicts: {stats.Conflicts}, Integrity: {stats.Integrity}, FK Errors: {stats.FkErrors}");
        }
        else
        {
            Console.WriteLine(JsonSerializer.Serialize(new
            {
                stats.Lexemes,
                stats.Senses,
                stats.Forms,
                stats.SentencePairs,
                stats.Rejects,
                stats.Conflicts,
                stats.Integrity,
                stats.FkErrors,
                sampleRejects = rejects.Take(20),
                sampleConflicts = conflicts.Take(20)
            }, CanonicalJson.PrettyOptions));
        }

        return 0;
    }

    private static int RunContentCommand(string[] subArgs)
    {
        if (subArgs.Length == 0)
        {
            Console.Error.WriteLine("Thiếu lệnh con cho `content`: audit | validate | coverage | duplicates | export | report.");
            return 1;
        }

        var sub = subArgs[0].ToLowerInvariant();
        var opts = ParseOptions(subArgs[1..]);
        var input = GetOpt(opts, "input", "content/drafts/alpha-tu-gioi-thieu.json");
        var format = GetOpt(opts, "format", "md");
        var strictGate = opts.ContainsKey("strict-gate");

        var qa = new ContentQaService();
        var bank = qa.LoadBank(input);

        switch (sub)
        {
            case "audit":
            case "report":
            {
                var report = qa.RunAudit(bank);
                var output = string.Equals(format, "json", StringComparison.OrdinalIgnoreCase)
                    ? JsonSerializer.Serialize(report, CanonicalJson.PrettyOptions)
                    : ContentQaService.RenderMarkdown(report);
                Console.WriteLine(output);
                if (!report.ValidationPassed) return 2;
                if (strictGate && !report.Coverage.ContentReadyGatePassed) return 2;
                return 0;
            }
            case "validate":
            {
                var issues = qa.Validate(bank);
                Console.WriteLine(JsonSerializer.Serialize(new { valid = issues.All(i => i.Severity != "ERROR"), issues }, CanonicalJson.PrettyOptions));
                return issues.Any(i => i.Severity == "ERROR") ? 2 : 0;
            }
            case "duplicates":
            {
                var dups = qa.FindDuplicates(bank);
                Console.WriteLine(JsonSerializer.Serialize(new { duplicateCount = dups.Count, duplicates = dups }, CanonicalJson.PrettyOptions));
                return dups.Count > 0 ? 2 : 0;
            }
            case "coverage":
            {
                var cov = qa.ComputeCoverage(bank);
                Console.WriteLine(JsonSerializer.Serialize(cov, CanonicalJson.PrettyOptions));
                return (strictGate && !cov.ContentReadyGatePassed) ? 2 : 0;
            }
            case "export":
            {
                var report = qa.RunAudit(bank);
                var dryRun = !opts.ContainsKey("apply");
                var outPath = GetOpt(opts, "output", "data/staging/content-published.json");
                var publishedOnly = new ContentBankDocument
                {
                    SchemaVersion = bank.SchemaVersion,
                    BankVersion = bank.BankVersion,
                    Lexemes = bank.Lexemes.Where(x => x.ReviewStatus == ReviewStatus.Published).ToList(),
                    GrammarLessons = bank.GrammarLessons.Where(x => x.ReviewStatus == ReviewStatus.Published).ToList(),
                    Translations = bank.Translations.Where(x => x.ReviewStatus == ReviewStatus.Published).ToList(),
                    GrammarExercises = bank.GrammarExercises.Where(x => x.ReviewStatus == ReviewStatus.Published).ToList()
                };
                if (!report.ValidationPassed)
                {
                    Console.Error.WriteLine("[BLOCKED] Không thể export content bank đang có lỗi validation.");
                    return 2;
                }
                if (!dryRun)
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(outPath))!);
                    File.WriteAllText(outPath, JsonSerializer.Serialize(publishedOnly, CanonicalJson.PrettyOptions));
                }
                Console.WriteLine(JsonSerializer.Serialize(new
                {
                    dryRun,
                    outputPath = outPath,
                    publishedLexemes = publishedOnly.Lexemes.Count,
                    publishedGrammarLessons = publishedOnly.GrammarLessons.Count,
                    publishedTranslations = publishedOnly.Translations.Count,
                    publishedGrammarExercises = publishedOnly.GrammarExercises.Count
                }, CanonicalJson.PrettyOptions));
                return 0;
            }
            default:
                return UnknownCommand($"content {sub}");
        }
    }

    private static Dictionary<string, string> ParseOptions(string[] args)
    {
        var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < args.Length; i++)
        {
            if (args[i].StartsWith("--", StringComparison.Ordinal))
            {
                var key = args[i][2..];
                if (i + 1 < args.Length && !args[i + 1].StartsWith("--", StringComparison.Ordinal))
                {
                    dict[key] = args[i + 1];
                    i++;
                }
                else
                {
                    dict[key] = "true";
                }
            }
        }
        return dict;
    }

    private static string GetOpt(Dictionary<string, string> opts, string key, string fallback) =>
        opts.TryGetValue(key, out var val) ? val : fallback;

    private static string RequireOpt(Dictionary<string, string> opts, string key) =>
        opts.TryGetValue(key, out var val) && !string.IsNullOrWhiteSpace(val)
            ? val
            : throw new ArgumentException($"Thiếu tham số bắt buộc: --{key}");

    private static int UnknownCommand(string command)
    {
        Console.Error.WriteLine($"Lệnh không hợp lệ: '{command}'. Chạy --help để xem hướng dẫn.");
        return 1;
    }

    private static void PrintHelp()
    {
        Console.WriteLine("""
            DeutschQuest.DataProcessor (.NET 10 CLI) — Pipeline từ điển & QA nội dung offline

            Cú pháp:
              dotnet run --project tools/DeutschQuest.DataProcessor -- <lệnh> [tùy chọn]

            Các lệnh chính:
              audit       [--source S1..S7] [--raw-dir data/raw] [--format md|json] [--output <file>]
              download    --source <id> [--raw-dir data/raw] [--dry-run]
              import      --source <id> --input <file> [--staging <db>] [--batch-size 250] [--dry-run]
              normalize   [--staging <db>]
              merge       [--staging <db>] [--dry-run]
              validate    [--staging <db>]
              export      --dataset-version <ver> [--staging <db>] [--output-dir <dir>] [--dry-run]
              verify-pack --pack-dir <dir>
              report      [--staging <db>] [--format json|md]

            Lệnh kiểm toán nội dung (Phase 1 -> 8.5):
              content audit|validate|coverage|duplicates|export|report
                      [--input content/drafts/alpha-tu-gioi-thieu.json] [--format md|json] [--strict-gate] [--apply]

            Mã thoát:
              0 = Thành công | 1 = Lỗi cú pháp/hệ thống | 2 = Lỗi validation/gate | 3 = Bị chặn bản quyền/chính sách
            """);
    }
}
