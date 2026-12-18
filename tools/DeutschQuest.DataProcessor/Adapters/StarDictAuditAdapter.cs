using System.Buffers.Binary;
using System.IO.Compression;
using System.Text;

namespace DeutschQuest.DataProcessor.Adapters;

public sealed record StarDictAuditResult
{
    public required int Entries { get; init; }
    public required int DistinctHeads { get; init; }
    public required int ExactHeadsInS4 { get; init; }
    public required string IfoContent { get; init; }
    public required bool CrcValid { get; init; }
}

/// <summary>
/// Read-only StarDict ZIP audit adapter (.ifo/.idx/.dict).
/// Strictly audit-only: S5 redistribution is BLOCKED by license gate.
/// </summary>
public sealed class StarDictAuditAdapter
{
    public StarDictAuditResult AuditZip(string zipPath, HashSet<string>? s4DeWords = null)
    {
        using var archive = ZipFile.OpenRead(zipPath);

        // Verify CRC of every entry by reading through streams
        var crcValid = true;
        foreach (var entry in archive.Entries)
        {
            try
            {
                using var s = entry.Open();
                var buf = new byte[65536];
                while (s.Read(buf, 0, buf.Length) > 0) { }
            }
            catch (InvalidDataException)
            {
                crcValid = false;
            }
        }

        var idxEntry = archive.GetEntry("DucViet/star_ducviet.idx")
            ?? throw new InvalidDataException("Không tìm thấy DucViet/star_ducviet.idx trong ZIP.");
        var dictEntry = archive.GetEntry("DucViet/star_ducviet.dict")
            ?? throw new InvalidDataException("Không tìm thấy DucViet/star_ducviet.dict trong ZIP.");
        var ifoEntry = archive.GetEntry("DucViet/star_ducviet.ifo")
            ?? throw new InvalidDataException("Không tìm thấy DucViet/star_ducviet.ifo trong ZIP.");

        byte[] idxBytes;
        using (var idxStream = idxEntry.Open())
        using (var ms = new MemoryStream())
        {
            idxStream.CopyTo(ms);
            idxBytes = ms.ToArray();
        }

        string ifoContent;
        using (var ifoStream = ifoEntry.Open())
        using (var reader = new StreamReader(ifoStream, Encoding.UTF8))
        {
            ifoContent = reader.ReadToEnd();
        }

        var dictSize = dictEntry.Length;
        var pos = 0;
        var entries = 0;
        var heads = new HashSet<string>(StringComparer.Ordinal);

        while (pos < idxBytes.Length)
        {
            var zeroIdx = Array.IndexOf(idxBytes, (byte)0, pos);
            if (zeroIdx < 0 || zeroIdx + 9 > idxBytes.Length)
            {
                throw new InvalidDataException($"Định dạng StarDict .idx hỏng tại byte {pos}.");
            }

            var head = Encoding.UTF8.GetString(idxBytes, pos, zeroIdx - pos);
            var offset = BinaryPrimitives.ReadUInt32BigEndian(idxBytes.AsSpan(zeroIdx + 1, 4));
            var size = BinaryPrimitives.ReadUInt32BigEndian(idxBytes.AsSpan(zeroIdx + 5, 4));
            if ((long)offset + size > dictSize)
            {
                throw new InvalidDataException($"Con trỏ StarDict vượt kích thước .dict cho mục '{head}'.");
            }

            heads.Add(head);
            entries++;
            pos = zeroIdx + 9;
        }

        var overlap = s4DeWords is null ? 0 : heads.Count(h => s4DeWords.Contains(h));
        return new StarDictAuditResult
        {
            Entries = entries,
            DistinctHeads = heads.Count,
            ExactHeadsInS4 = overlap,
            IfoContent = ifoContent,
            CrcValid = crcValid
        };
    }
}
