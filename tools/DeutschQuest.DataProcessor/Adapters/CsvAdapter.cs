using System.Text;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Adapters;

/// <summary>
/// RFC 4180 streaming CSV parser supporting quoted fields, escaped quotes ("") and multiline values.
/// </summary>
public sealed class CsvAdapter
{
    public IEnumerable<TabularRow> ReadRows(
        string filePath,
        string sourceId = "csv",
        Action<RejectRecord>? onReject = null,
        char delimiter = ',')
    {
        using var reader = new StreamReader(filePath, Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
        return ReadRowsFromReader(reader, sourceId, onReject, delimiter).ToList();
    }

    public IEnumerable<TabularRow> ReadRowsFromReader(
        TextReader reader,
        string sourceId = "csv",
        Action<RejectRecord>? onReject = null,
        char delimiter = ',')
    {
        var records = ParseRecords(reader, delimiter, sourceId, onReject).ToList();
        if (records.Count == 0)
        {
            yield break;
        }

        var headers = records[0].Select(TextNormalization.ToNfc).ToArray();
        for (var i = 1; i < records.Count; i++)
        {
            var fields = records[i];
            if (fields.Count != headers.Length)
            {
                onReject?.Invoke(new RejectRecord
                {
                    SourceId = sourceId,
                    RecordLocator = $"row:{i + 1}",
                    ReasonCode = "CSV_COLUMN_MISMATCH",
                    Message = $"Dòng {i + 1} có {fields.Count} cột nhưng header có {headers.Length} cột."
                });
                continue;
            }

            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            for (var c = 0; c < headers.Length; c++)
            {
                dict[headers[c]] = TextNormalization.ToNfc(fields[c]);
            }
            yield return new TabularRow { RowNumber = i + 1, Columns = dict };
        }
    }

    private static IEnumerable<List<string>> ParseRecords(
        TextReader reader,
        char delimiter,
        string sourceId,
        Action<RejectRecord>? onReject)
    {
        var fields = new List<string>();
        var current = new StringBuilder();
        var inQuotes = false;
        var rowIndex = 1;

        int chInt;
        while ((chInt = reader.Read()) != -1)
        {
            var ch = (char)chInt;
            if (inQuotes)
            {
                if (ch == '"')
                {
                    if (reader.Peek() == '"')
                    {
                        reader.Read();
                        current.Append('"');
                    }
                    else
                    {
                        inQuotes = false;
                    }
                }
                else
                {
                    current.Append(ch);
                }
            }
            else
            {
                if (ch == '"' && current.Length == 0)
                {
                    inQuotes = true;
                }
                else if (ch == delimiter)
                {
                    fields.Add(current.ToString());
                    current.Clear();
                }
                else if (ch == '\r' || ch == '\n')
                {
                    if (ch == '\r' && reader.Peek() == '\n')
                    {
                        reader.Read();
                    }
                    fields.Add(current.ToString());
                    current.Clear();
                    if (fields.Count > 1 || fields[0].Length > 0)
                    {
                        yield return fields;
                        rowIndex++;
                    }
                    fields = [];
                }
                else
                {
                    current.Append(ch);
                }
            }
        }

        if (inQuotes)
        {
            onReject?.Invoke(new RejectRecord
            {
                SourceId = sourceId,
                RecordLocator = $"row:{rowIndex}",
                ReasonCode = "CSV_UNCLOSED_QUOTE",
                Message = $"Dấu ngoặc kép chưa đóng tại dòng {rowIndex}."
            });
            yield break;
        }

        if (current.Length > 0 || fields.Count > 0)
        {
            fields.Add(current.ToString());
            yield return fields;
        }
    }
}
