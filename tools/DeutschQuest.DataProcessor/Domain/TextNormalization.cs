using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace DeutschQuest.DataProcessor.Domain;

public static class TextNormalization
{
    public static string ToNfc(string input)
    {
        if (string.IsNullOrEmpty(input))
        {
            return string.Empty;
        }
        return input.Normalize(NormalizationForm.FormC).Trim();
    }

    public static string ToCasefold(string input) =>
        ToNfc(input).ToLowerInvariant();

    /// <summary>
    /// Secondary search key ONLY: folds German umlauts and ß for fuzzy/ASCII lookup.
    /// NEVER used as canonical ID so Maße and Masse remain distinct.
    /// </summary>
    public static string ToUmlautFold(string input)
    {
        var lower = ToCasefold(input);
        var sb = new StringBuilder(lower.Length + 4);
        foreach (var ch in lower)
        {
            switch (ch)
            {
                case 'ä': sb.Append("ae"); break;
                case 'ö': sb.Append("oe"); break;
                case 'ü': sb.Append("ue"); break;
                case 'ß': sb.Append("ss"); break;
                default: sb.Append(ch); break;
            }
        }
        return sb.ToString();
    }

    /// <summary>
    /// Deterministic canonical ID preserving exact German case, umlaut, sourceId, POS,
    /// homograph index and license group. Including sourceId guarantees entries from S1/S2/S3
    /// are NEVER silently merged or overwritten regardless of import order.
    /// </summary>
    public static string ComputeLexemeId(
        string language,
        string sourceId,
        string lemmaNfc,
        string pos,
        int homographIndex,
        string licenseGroup)
    {
        var canonical = $"lex|{ToNfc(language)}|{ToNfc(sourceId).ToUpperInvariant()}|{ToNfc(lemmaNfc)}|{ToNfc(pos).ToLowerInvariant()}|{homographIndex}|{ToNfc(licenseGroup)}";
        return "lex_" + ComputeShortSha256(canonical, 16);
    }

    public static string ComputeConflictId(string lemmaNfc, string pos, string field, string sourceA, string sourceB)
    {
        var (first, second) = string.CompareOrdinal(sourceA, sourceB) <= 0 ? (sourceA, sourceB) : (sourceB, sourceA);
        var canonical = $"cfl|{ToNfc(lemmaNfc)}|{ToNfc(pos).ToLowerInvariant()}|{ToNfc(field)}|{first}|{second}";
        return "cfl_" + ComputeShortSha256(canonical, 16);
    }

    public static string ComputeSenseId(string lexemeId, int senseIndex, string primaryGlossKey)
    {
        var canonical = $"sns|{lexemeId}|{senseIndex}|{ToNfc(primaryGlossKey)}";
        return "sns_" + ComputeShortSha256(canonical, 16);
    }

    public static string ComputeFormId(string lexemeId, string formNfc, IEnumerable<string> features)
    {
        var orderedFeatures = string.Join(",", features.Select(ToNfc).OrderBy(f => f, StringComparer.Ordinal));
        var canonical = $"frm|{lexemeId}|{ToNfc(formNfc)}|{orderedFeatures}";
        return "frm_" + ComputeShortSha256(canonical, 16);
    }

    public static string ComputePairId(string deSentenceId, string viSentenceId)
    {
        var canonical = $"pair|de:{deSentenceId}|vi:{viSentenceId}";
        return "pair_" + ComputeShortSha256(canonical, 16);
    }

    public static string ComputeSha256Hex(ReadOnlySpan<byte> bytes)
    {
        Span<byte> hash = stackalloc byte[32];
        SHA256.HashData(bytes, hash);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public static string ComputeFileSha256(string filePath)
    {
        using var stream = File.OpenRead(filePath);
        var hash = SHA256.HashData(stream);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public static string ComputeShortSha256(string text, int hexLength)
    {
        var bytes = Encoding.UTF8.GetBytes(text);
        return ComputeSha256Hex(bytes)[..hexLength];
    }
}

public static class CanonicalJson
{
    public static readonly JsonSerializerOptions ReadOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true
    };

    public static readonly JsonSerializerOptions CompactOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = false
    };

    public static readonly JsonSerializerOptions PrettyOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = true
    };
}
