using System.Text.Json;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Adapters;

public sealed class JsonAdapter
{
    public IReadOnlyList<TabularRow> ReadArrayObjects(string filePath, Action<RejectRecord>? onReject = null, string sourceId = "json")
    {
        using var stream = File.OpenRead(filePath);
        using var doc = JsonDocument.Parse(stream);
        var rows = new List<TabularRow>();

        if (doc.RootElement.ValueKind != JsonValueKind.Array)
        {
            onReject?.Invoke(new RejectRecord
            {
                SourceId = sourceId,
                RecordLocator = "root",
                ReasonCode = "EXPECTED_JSON_ARRAY",
                Message = "Tệp JSON đầu vào phải là mảng các object."
            });
            return rows;
        }

        var idx = 0;
        foreach (var item in doc.RootElement.EnumerateArray())
        {
            idx++;
            if (item.ValueKind != JsonValueKind.Object)
            {
                onReject?.Invoke(new RejectRecord
                {
                    SourceId = sourceId,
                    RecordLocator = $"index:{idx}",
                    ReasonCode = "EXPECTED_JSON_OBJECT",
                    Message = $"Phần tử #{idx} không phải JSON object."
                });
                continue;
            }

            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var prop in item.EnumerateObject())
            {
                dict[TextNormalization.ToNfc(prop.Name)] = prop.Value.ValueKind switch
                {
                    JsonValueKind.String => TextNormalization.ToNfc(prop.Value.GetString() ?? ""),
                    JsonValueKind.Null => "",
                    _ => prop.Value.GetRawText()
                };
            }
            rows.Add(new TabularRow { RowNumber = idx, Columns = dict });
        }

        return rows;
    }
}
