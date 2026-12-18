using System.IO.Compression;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Adapters;

public sealed class JsonlAdapter
{
    public static string InferGlossLanguage(string sourceId) => sourceId.ToUpperInvariant() switch
    {
        "S1" => "en",
        "S2" => "de",
        "S3" => "vi",
        _ => "und"
    };

    /// <summary>
    /// Streams Wiktextract JSONL / JSONL.GZ / JSONL.PART without loading the corpus into memory.
    /// Rejects are reported via callback; partial tail lines in .part files are safely skipped.
    /// </summary>
    public async IAsyncEnumerable<RawWiktionaryEntry> StreamEntriesAsync(
        string filePath,
        string sourceId,
        Action<RejectRecord>? onReject = null,
        Action<int>? onPartialTailSkipped = null,
        [EnumeratorCancellation] CancellationToken ct = default)
    {
        var isGzip = filePath.EndsWith(".gz", StringComparison.OrdinalIgnoreCase);
        var isPart = filePath.EndsWith(".part", StringComparison.OrdinalIgnoreCase);
        var glossLang = InferGlossLanguage(sourceId);

        await using var fileStream = new FileStream(
            filePath, FileMode.Open, FileAccess.Read, FileShare.Read, bufferSize: 65536, useAsync: true);
        await using Stream stream = isGzip
            ? new GZipStream(fileStream, CompressionMode.Decompress)
            : fileStream;

        // Read line-by-line while detecting whether the final line of a .part file ends with '\n'
        using var ms = new MemoryStream(4096);
        var buffer = new byte[65536];
        var lineNumber = 0;

        while (true)
        {
            ct.ThrowIfCancellationRequested();
            var bytesRead = await stream.ReadAsync(buffer, ct);
            if (bytesRead == 0)
            {
                if (ms.Length > 0)
                {
                    if (isPart)
                    {
                        onPartialTailSkipped?.Invoke(1);
                    }
                    else
                    {
                        lineNumber++;
                        var lastEntry = ParseLine(ms.ToArray(), lineNumber, sourceId, glossLang, onReject);
                        if (lastEntry is not null)
                        {
                            yield return lastEntry;
                        }
                    }
                }
                break;
            }

            var start = 0;
            for (var i = 0; i < bytesRead; i++)
            {
                if (buffer[i] == (byte)'\n')
                {
                    ms.Write(buffer, start, i - start);
                    lineNumber++;
                    if (ms.Length > 0)
                    {
                        var entry = ParseLine(ms.ToArray(), lineNumber, sourceId, glossLang, onReject);
                        if (entry is not null)
                        {
                            yield return entry;
                        }
                        ms.SetLength(0);
                    }
                    start = i + 1;
                }
            }

            if (start < bytesRead)
            {
                ms.Write(buffer, start, bytesRead - start);
            }
        }
    }

    private static RawWiktionaryEntry? ParseLine(
        byte[] utf8Bytes,
        int lineNumber,
        string sourceId,
        string glossLang,
        Action<RejectRecord>? onReject)
    {
        var locator = $"line:{lineNumber}";
        try
        {
            var offset = 0;
            var len = utf8Bytes.Length;
            // Strip UTF-8 BOM on line 1 if present
            if (lineNumber == 1 && len >= 3 && utf8Bytes[0] == 0xEF && utf8Bytes[1] == 0xBB && utf8Bytes[2] == 0xBF)
            {
                offset = 3;
                len -= 3;
            }
            // Strip trailing \r if CRLF
            if (len > 0 && utf8Bytes[offset + len - 1] == (byte)'\r')
            {
                len--;
            }
            if (len == 0)
            {
                return null;
            }

            using var doc = JsonDocument.Parse(utf8Bytes.AsMemory(offset, len));
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                onReject?.Invoke(new RejectRecord
                {
                    SourceId = sourceId,
                    RecordLocator = locator,
                    ReasonCode = "INVALID_JSON_KIND",
                    Message = "Dòng JSONL không phải JSON object."
                });
                return null;
            }

            var langCode = root.TryGetProperty("lang_code", out var lcProp) && lcProp.ValueKind == JsonValueKind.String
                ? lcProp.GetString() ?? "(absent)"
                : "(absent)";

            var word = root.TryGetProperty("word", out var wProp) && wProp.ValueKind == JsonValueKind.String
                ? TextNormalization.ToNfc(wProp.GetString() ?? "")
                : "";

            if (string.IsNullOrEmpty(word))
            {
                if (langCode == "de")
                {
                    onReject?.Invoke(new RejectRecord
                    {
                        SourceId = sourceId,
                        RecordLocator = locator,
                        ReasonCode = "MISSING_WORD",
                        Message = "Bản ghi tiếng Đức thiếu trường word."
                    });
                    return null;
                }

                // Preserve non-DE row count for accurate multi-language dump auditing (matches Phase 0 profile.py)
                return new RawWiktionaryEntry
                {
                    SourceId = sourceId,
                    RecordLocator = locator,
                    Word = "",
                    LangCode = langCode,
                    Pos = "unknown",
                    GlossLanguage = glossLang
                };
            }

            var pos = root.TryGetProperty("pos", out var posProp) && posProp.ValueKind == JsonValueKind.String
                ? TextNormalization.ToNfc(posProp.GetString() ?? "unknown")
                : "unknown";

            var ipas = new List<string>();
            if (root.TryGetProperty("sounds", out var soundsProp) && soundsProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var s in soundsProp.EnumerateArray())
                {
                    if (s.ValueKind == JsonValueKind.Object &&
                        s.TryGetProperty("ipa", out var ipaProp) &&
                        ipaProp.ValueKind == JsonValueKind.String)
                    {
                        var ipa = TextNormalization.ToNfc(ipaProp.GetString() ?? "");
                        if (!string.IsNullOrEmpty(ipa) && !ipas.Contains(ipa, StringComparer.Ordinal))
                        {
                            ipas.Add(ipa);
                        }
                    }
                }
            }

            var forms = new List<RawForm>();
            if (root.TryGetProperty("forms", out var formsProp) && formsProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var f in formsProp.EnumerateArray())
                {
                    if (f.ValueKind != JsonValueKind.Object) continue;
                    var fText = f.TryGetProperty("form", out var fp) && fp.ValueKind == JsonValueKind.String
                        ? TextNormalization.ToNfc(fp.GetString() ?? "")
                        : "";
                    if (string.IsNullOrEmpty(fText)) continue;

                    var fTags = ReadStringArray(f, "tags");
                    forms.Add(new RawForm { Form = fText, Tags = fTags });
                }
            }

            var senses = new List<RawSense>();
            if (root.TryGetProperty("senses", out var sensesProp) && sensesProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var s in sensesProp.EnumerateArray())
                {
                    if (s.ValueKind != JsonValueKind.Object) continue;

                    var glosses = ReadStringArray(s, "glosses");
                    var tags = ReadStringArray(s, "tags");
                    var formOfTargets = new List<string>();
                    var isFormOf = tags.Contains("form-of", StringComparer.OrdinalIgnoreCase);

                    if (s.TryGetProperty("form_of", out var foProp) && foProp.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var fo in foProp.EnumerateArray())
                        {
                            isFormOf = true;
                            if (fo.ValueKind == JsonValueKind.Object &&
                                fo.TryGetProperty("word", out var fow) &&
                                fow.ValueKind == JsonValueKind.String)
                            {
                                var target = TextNormalization.ToNfc(fow.GetString() ?? "");
                                if (!string.IsNullOrEmpty(target))
                                {
                                    formOfTargets.Add(target);
                                }
                            }
                        }
                    }

                    var examples = new List<RawExample>();
                    if (s.TryGetProperty("examples", out var exProp) && exProp.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var ex in exProp.EnumerateArray())
                        {
                            if (ex.ValueKind != JsonValueKind.Object) continue;
                            var text = ex.TryGetProperty("text", out var tp) && tp.ValueKind == JsonValueKind.String
                                ? TextNormalization.ToNfc(tp.GetString() ?? "")
                                : "";
                            if (string.IsNullOrEmpty(text)) continue;

                            var trans = ex.TryGetProperty("english", out var ep) && ep.ValueKind == JsonValueKind.String
                                ? TextNormalization.ToNfc(ep.GetString() ?? "")
                                : (ex.TryGetProperty("translation", out var trp) && trp.ValueKind == JsonValueKind.String
                                    ? TextNormalization.ToNfc(trp.GetString() ?? "")
                                    : null);

                            examples.Add(new RawExample { Text = text, Translation = string.IsNullOrEmpty(trans) ? null : trans });
                        }
                    }

                    senses.Add(new RawSense
                    {
                        Glosses = glosses,
                        Tags = tags,
                        IsFormOf = isFormOf,
                        FormOfTargets = formOfTargets,
                        Examples = examples
                    });
                }
            }

            return new RawWiktionaryEntry
            {
                SourceId = sourceId,
                RecordLocator = locator,
                Word = word,
                LangCode = langCode,
                Pos = pos,
                GlossLanguage = glossLang,
                Ipa = ipas,
                Forms = forms,
                Senses = senses
            };
        }
        catch (JsonException ex)
        {
            var excerpt = Encoding.UTF8.GetString(utf8Bytes, 0, Math.Min(utf8Bytes.Length, 120));
            onReject?.Invoke(new RejectRecord
            {
                SourceId = sourceId,
                RecordLocator = locator,
                ReasonCode = "MALFORMED_JSON",
                Message = $"Lỗi cú pháp JSON tại {locator}: {ex.Message}",
                SampleExcerpt = excerpt
            });
            return null;
        }
    }

    private static List<string> ReadStringArray(JsonElement obj, string propertyName)
    {
        var list = new List<string>();
        if (obj.TryGetProperty(propertyName, out var prop) && prop.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in prop.EnumerateArray())
            {
                if (item.ValueKind == JsonValueKind.String)
                {
                    var val = TextNormalization.ToNfc(item.GetString() ?? "");
                    if (!string.IsNullOrEmpty(val))
                    {
                        list.Add(val);
                    }
                }
            }
        }
        return list;
    }
}
