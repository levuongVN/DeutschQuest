using System.IO.Compression;
using System.Text;
using DeutschQuest.DataProcessor.Adapters;
using DeutschQuest.DataProcessor.Domain;
using DeutschQuest.DataProcessor.Services;
using Xunit;

namespace DeutschQuest.DataProcessor.Tests;

public sealed class NormalizationAndAdaptersTests
{
    [Fact]
    [Trait("Category", "Fixture")]
    public void Normalization_PreservesNfcCaseAndUmlaut_DistinguishesMasseAndMasseWithEszett()
    {
        // Decomposed NFD "Bu\u0308cher" must normalize to NFC "Bücher"
        var nfd = "Bu\u0308cher";
        var nfc = TextNormalization.ToNfc(nfd);
        Assert.Equal("Bücher", nfc);
        Assert.Equal("bücher", TextNormalization.ToCasefold(nfc));
        Assert.Equal("buecher", TextNormalization.ToUmlautFold(nfc));

        // Maße and Masse MUST get distinct canonical LexemeIds even though umlaut-fold collides
        var idMasseEszett = TextNormalization.ComputeLexemeId("de", "S1", "Maße", "noun", 1, "cc-by-sa-wiktionary");
        var idMasseDoubleS = TextNormalization.ComputeLexemeId("de", "S1", "Masse", "noun", 1, "cc-by-sa-wiktionary");
        Assert.NotEqual(idMasseEszett, idMasseDoubleS);
        Assert.Equal("masse", TextNormalization.ToUmlautFold("Maße"));
        Assert.Equal("masse", TextNormalization.ToUmlautFold("Masse"));

        // Homographs with different homograph index get distinct IDs
        var bank1 = TextNormalization.ComputeLexemeId("de", "S2", "Bank", "noun", 1, "cc-by-sa-wiktionary");
        var bank2 = TextNormalization.ComputeLexemeId("de", "S2", "Bank", "noun", 2, "cc-by-sa-wiktionary");
        Assert.NotEqual(bank1, bank2);

        // Same lemma/POS/homograph across different sources MUST get distinct IDs (never silently merged)
        var bankS1 = TextNormalization.ComputeLexemeId("de", "S1", "Bank", "noun", 1, "cc-by-sa-wiktionary");
        var bankS3 = TextNormalization.ComputeLexemeId("de", "S3", "Bank", "noun", 1, "cc-by-sa-wiktionary");
        Assert.NotEqual(bankS1, bank1);
        Assert.NotEqual(bankS1, bankS3);
        Assert.NotEqual(bank1, bankS3);
    }

    [Fact]
    public async Task JsonlAdapter_HandlesMalformedLinesAndPartialTail()
    {
        var tempFile = Path.Combine(Path.GetTempPath(), $"dq-test-{Guid.NewGuid():N}.jsonl.part");
        try
        {
            var content =
                "{\"word\":\"Bücher\",\"lang_code\":\"de\",\"pos\":\"noun\",\"senses\":[{\"glosses\":[\"books\"]}],\"forms\":[{\"form\":\"Buch\",\"tags\":[\"singular\"]}]}\n" +
                "{MALFORMED JSON LINE\n" +
                "{\"word\":\"partial-no-newline\",\"lang_code\":\"de\"";
            await File.WriteAllTextAsync(tempFile, content, Encoding.UTF8);

            var adapter = new JsonlAdapter();
            var rejects = new List<RejectRecord>();
            var partialSkipped = 0;
            var entries = new List<RawWiktionaryEntry>();

            await foreach (var e in adapter.StreamEntriesAsync(
                tempFile,
                "S1",
                onReject: r => rejects.Add(r),
                onPartialTailSkipped: n => partialSkipped += n))
            {
                entries.Add(e);
            }

            Assert.Single(entries);
            Assert.Equal("Bücher", entries[0].Word);
            Assert.Single(rejects);
            Assert.Equal("MALFORMED_JSON", rejects[0].ReasonCode);
            Assert.Equal(1, partialSkipped);
        }
        finally
        {
            if (File.Exists(tempFile)) File.Delete(tempFile);
        }
    }

    [Fact]
    public void CsvAdapter_ParsesQuotedMultilineAndRejectsColumnMismatch()
    {
        var csv = "lemma,meaning,note\n" +
                  "\"Bank\",\"ngân hàng, ghế băng\",\"dòng 1\ndòng 2 có \"\"ngoặc kép\"\"\"\n" +
                  "\"Schule\",\"trường học\"\n";

        var adapter = new CsvAdapter();
        var rejects = new List<RejectRecord>();
        using var reader = new StringReader(csv);
        var rows = adapter.ReadRowsFromReader(reader, "test-csv", r => rejects.Add(r)).ToList();

        Assert.Single(rows);
        Assert.Equal("Bank", rows[0].Columns["lemma"]);
        Assert.Equal("ngân hàng, ghế băng", rows[0].Columns["meaning"]);
        Assert.Contains("dòng 2 có \"ngoặc kép\"", rows[0].Columns["note"]);
        Assert.Single(rejects);
        Assert.Equal("CSV_COLUMN_MISMATCH", rejects[0].ReasonCode);
    }

    [Fact]
    public void XlsxAdapter_ReadsValidBoundedWorkbookAndRejectsMacros()
    {
        var validPath = Path.Combine(Path.GetTempPath(), $"dq-valid-{Guid.NewGuid():N}.xlsx");
        var macroPath = Path.Combine(Path.GetTempPath(), $"dq-macro-{Guid.NewGuid():N}.xlsx");
        try
        {
            CreateMinimalXlsx(validPath, includeMacro: false);
            CreateMinimalXlsx(macroPath, includeMacro: true);

            var adapter = new XlsxAdapter();
            var rows = adapter.ReadFirstWorksheet(validPath);
            Assert.Single(rows);
            Assert.Equal("heißen", rows[0].Columns["lemma"]);
            Assert.Equal("tên là", rows[0].Columns["meaning"]);

            Assert.Throws<InvalidDataException>(() => adapter.ReadFirstWorksheet(macroPath));
        }
        finally
        {
            if (File.Exists(validPath)) File.Delete(validPath);
            if (File.Exists(macroPath)) File.Delete(macroPath);
        }
    }

    [Fact]
    public async Task SafeDownloader_EnforcesAllowlistHttpsAndPermissionPolicy()
    {
        Assert.Throws<InvalidOperationException>(() => SafeDownloader.ValidateUrl("http://kaikki.org/test.jsonl"));
        Assert.Throws<InvalidOperationException>(() => SafeDownloader.ValidateUrl("https://evil.example.com/data.jsonl"));
        SafeDownloader.ValidateUrl("https://kaikki.org/viwiktionary/raw-wiktextract-data.jsonl.gz");

        var blockedSource = new SourceDescriptor
        {
            Id = "S5",
            Name = "StarDict",
            Format = "stardict-zip",
            FileName = "DucViet.zip",
            OfficialUrl = "https://downloads.sourceforge.net/project/ovdp/Stardict/German/DucViet.zip",
            License = "Unknown",
            LicenseGroup = "blocked",
            PermissionStatus = PermissionStatus.BlockedRedistribution,
            PublicExportAllowed = false,
            Attribution = "OVDP",
            Obligations = "Blocked"
        };

        var downloader = new SafeDownloader();
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            downloader.DownloadAsync(blockedSource, Path.GetTempPath(), dryRun: true));
    }

    private static void CreateMinimalXlsx(string path, bool includeMacro)
    {
        using var zip = ZipFile.Open(path, ZipArchiveMode.Create);
        WriteZipEntry(zip, "xl/sharedStrings.xml",
            """
            <?xml version="1.0" encoding="UTF-8"?>
            <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <si><t>lemma</t></si>
              <si><t>meaning</t></si>
              <si><t>heißen</t></si>
              <si><t>tên là</t></si>
            </sst>
            """);
        WriteZipEntry(zip, "xl/worksheets/sheet1.xml",
            """
            <?xml version="1.0" encoding="UTF-8"?>
            <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <sheetData>
                <row r="1">
                  <c r="A1" t="s"><v>0</v></c>
                  <c r="B1" t="s"><v>1</v></c>
                </row>
                <row r="2">
                  <c r="A2" t="s"><v>2</v></c>
                  <c r="B2" t="s"><v>3</v></c>
                </row>
              </sheetData>
            </worksheet>
            """);
        if (includeMacro)
        {
            WriteZipEntry(zip, "xl/vbaProject.bin", "fake-macro");
        }
    }

    private static void WriteZipEntry(ZipArchive zip, string entryName, string content)
    {
        var entry = zip.CreateEntry(entryName);
        using var writer = new StreamWriter(entry.Open(), Encoding.UTF8);
        writer.Write(content);
    }
}
