using System.IO.Compression;
using System.Xml;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Adapters;

/// <summary>
/// Safe bounded OpenXML (.xlsx) reader using ZipArchive + XmlReader.
/// Enforces archive uncompressed size limit, max rows, max cells and forbids DTD/macros.
/// </summary>
public sealed class XlsxAdapter
{
    public long MaxUncompressedBytes { get; init; } = 32 * 1024 * 1024;
    public int MaxRows { get; init; } = 50_000;
    public int MaxCells { get; init; } = 500_000;

    private static readonly XmlReaderSettings SafeXmlSettings = new()
    {
        DtdProcessing = DtdProcessing.Prohibit,
        XmlResolver = null,
        IgnoreWhitespace = false
    };

    public IReadOnlyList<TabularRow> ReadFirstWorksheet(string filePath)
    {
        using var zip = ZipFile.OpenRead(filePath);
        long totalUncompressed = 0;
        foreach (var entry in zip.Entries)
        {
            if (entry.FullName.Contains("..", StringComparison.Ordinal))
            {
                throw new InvalidDataException($"Đường dẫn archive không hợp lệ: {entry.FullName}");
            }
            if (entry.FullName.EndsWith("vbaProject.bin", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidDataException("Từ chối đọc tệp XLSX chứa macro (vbaProject.bin).");
            }
            totalUncompressed += entry.Length;
            if (totalUncompressed > MaxUncompressedBytes)
            {
                throw new InvalidDataException($"Kích thước giải nén XLSX vượt giới hạn {MaxUncompressedBytes} bytes.");
            }
        }

        var sharedStrings = ReadSharedStrings(zip);
        var sheetEntry = zip.GetEntry("xl/worksheets/sheet1.xml")
            ?? throw new InvalidDataException("Không tìm thấy xl/worksheets/sheet1.xml trong tệp XLSX.");

        var rawRows = new List<Dictionary<int, string>>();
        var cellCount = 0;

        using (var stream = sheetEntry.Open())
        using (var reader = XmlReader.Create(stream, SafeXmlSettings))
        {
            Dictionary<int, string>? currentRow = null;
            var currentCol = 0;
            string? currentCellType = null;

            while (reader.Read())
            {
                if (reader.NodeType == XmlNodeType.Element)
                {
                    if (reader.LocalName == "row")
                    {
                        if (rawRows.Count >= MaxRows)
                        {
                            throw new InvalidDataException($"Số dòng XLSX vượt giới hạn {MaxRows}.");
                        }
                        currentRow = new Dictionary<int, string>();
                        rawRows.Add(currentRow);
                        currentCol = 0;
                    }
                    else if (reader.LocalName == "c" && currentRow is not null)
                    {
                        cellCount++;
                        if (cellCount > MaxCells)
                        {
                            throw new InvalidDataException($"Tổng số ô XLSX vượt giới hạn {MaxCells}.");
                        }
                        var cellRef = reader.GetAttribute("r");
                        currentCol = string.IsNullOrEmpty(cellRef) ? currentCol : ParseColumnIndex(cellRef);
                        currentCellType = reader.GetAttribute("t");
                    }
                    else if ((reader.LocalName == "v" || reader.LocalName == "t") && currentRow is not null)
                    {
                        var val = reader.ReadElementContentAsString();
                        if (currentCellType == "s" && int.TryParse(val, out var ssIdx) && ssIdx >= 0 && ssIdx < sharedStrings.Count)
                        {
                            val = sharedStrings[ssIdx];
                        }
                        currentRow[currentCol] = TextNormalization.ToNfc(val);
                        currentCol++;
                    }
                }
            }
        }

        if (rawRows.Count == 0)
        {
            return [];
        }

        var headerMap = rawRows[0];
        var result = new List<TabularRow>();
        for (var i = 1; i < rawRows.Count; i++)
        {
            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var (colIdx, headerName) in headerMap)
            {
                if (string.IsNullOrWhiteSpace(headerName)) continue;
                dict[headerName] = rawRows[i].TryGetValue(colIdx, out var cellVal) ? cellVal : "";
            }
            result.Add(new TabularRow { RowNumber = i + 1, Columns = dict });
        }

        return result;
    }

    private static List<string> ReadSharedStrings(ZipArchive zip)
    {
        var list = new List<string>();
        var entry = zip.GetEntry("xl/sharedStrings.xml");
        if (entry is null) return list;

        using var stream = entry.Open();
        using var reader = XmlReader.Create(stream, SafeXmlSettings);
        while (reader.Read())
        {
            if (reader.NodeType == XmlNodeType.Element && reader.LocalName == "si")
            {
                using var sub = reader.ReadSubtree();
                var parts = new List<string>();
                while (sub.Read())
                {
                    if (sub.NodeType == XmlNodeType.Element && sub.LocalName == "t")
                    {
                        parts.Add(sub.ReadElementContentAsString());
                    }
                }
                list.Add(TextNormalization.ToNfc(string.Concat(parts)));
            }
        }
        return list;
    }

    private static int ParseColumnIndex(string cellRef)
    {
        var col = 0;
        foreach (var ch in cellRef)
        {
            if (!char.IsLetter(ch)) break;
            col = col * 26 + (char.ToUpperInvariant(ch) - 'A' + 1);
        }
        return Math.Max(0, col - 1);
    }
}
