using System.Security.Cryptography;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Services;

public sealed record DownloadResult
{
    public required string SourceId { get; init; }
    public required string Url { get; init; }
    public required string DestinationPath { get; init; }
    public required long BytesDownloaded { get; init; }
    public required string Sha256 { get; init; }
    public required bool DryRun { get; init; }
}

/// <summary>
/// Safe streaming downloader with host allowlist, bounded timeout, size cap,
/// streaming SHA-256 and atomic temp-file rename.
/// </summary>
public sealed class SafeDownloader
{
    public static readonly HashSet<string> AllowedHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "kaikki.org",
        "github.com",
        "objects.githubusercontent.com",
        "huggingface.co",
        "downloads.tatoeba.org",
        "downloads.sourceforge.net"
    };

    public long MaxBytes { get; init; } = 250L * 1024 * 1024;
    public TimeSpan Timeout { get; init; } = TimeSpan.FromMinutes(3);

    public static void ValidateUrl(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
        {
            throw new InvalidOperationException($"URL không hợp lệ: '{url}'.");
        }
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"Chỉ chấp nhận HTTPS cho tải nguồn: '{url}'.");
        }
        if (!AllowedHosts.Contains(uri.Host))
        {
            throw new InvalidOperationException($"Host '{uri.Host}' không nằm trong danh sách cho phép (allowlist).");
        }
    }

    public async Task<DownloadResult> DownloadAsync(
        SourceDescriptor source,
        string outputDir,
        bool dryRun,
        HttpMessageHandler? handler = null,
        CancellationToken ct = default)
    {
        if (source.PermissionStatus is PermissionStatus.BlockedRedistribution or PermissionStatus.ReferenceOnly)
        {
            throw new InvalidOperationException(
                $"Nguồn {source.Id} ({source.PermissionStatus}) bị chặn tải tự động theo chính sách bản quyền.");
        }

        ValidateUrl(source.OfficialUrl);

        var fileName = Path.GetFileName(source.FileName);
        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new InvalidOperationException($"Nguồn {source.Id} không có tên tệp snapshot.");
        }

        var destPath = Path.Combine(outputDir, fileName);
        if (dryRun)
        {
            return new DownloadResult
            {
                SourceId = source.Id,
                Url = source.OfficialUrl,
                DestinationPath = destPath,
                BytesDownloaded = 0,
                Sha256 = "",
                DryRun = true
            };
        }

        Directory.CreateDirectory(outputDir);
        var tempPath = destPath + ".tmp." + Guid.NewGuid().ToString("N")[..8];

        try
        {
            using var client = handler is null ? new HttpClient() : new HttpClient(handler, disposeHandler: false);
            client.Timeout = Timeout;
            client.DefaultRequestHeaders.UserAgent.ParseAdd("DeutschQuest-DataProcessor/1.0");

            using var response = await client.GetAsync(source.OfficialUrl, HttpCompletionOption.ResponseHeadersRead, ct);
            response.EnsureSuccessStatusCode();

            if (response.Content.Headers.ContentLength is long contentLen && contentLen > MaxBytes)
            {
                throw new InvalidOperationException($"Kích thước tệp ({contentLen} bytes) vượt giới hạn {MaxBytes} bytes.");
            }

            long totalBytes = 0;
            using var hasher = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);

            await using (var remoteStream = await response.Content.ReadAsStreamAsync(ct))
            await using (var fileStream = new FileStream(tempPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 65536, useAsync: true))
            {
                var buffer = new byte[65536];
                int read;
                while ((read = await remoteStream.ReadAsync(buffer, ct)) > 0)
                {
                    totalBytes += read;
                    if (totalBytes > MaxBytes)
                    {
                        throw new InvalidOperationException($"Tải xuống vượt quá giới hạn kích thước {MaxBytes} bytes.");
                    }
                    hasher.AppendData(buffer, 0, read);
                    await fileStream.WriteAsync(buffer.AsMemory(0, read), ct);
                }
            }

            var sha = Convert.ToHexString(hasher.GetHashAndReset()).ToLowerInvariant();
            File.Move(tempPath, destPath, overwrite: true);

            return new DownloadResult
            {
                SourceId = source.Id,
                Url = source.OfficialUrl,
                DestinationPath = destPath,
                BytesDownloaded = totalBytes,
                Sha256 = sha,
                DryRun = false
            };
        }
        catch
        {
            if (File.Exists(tempPath))
            {
                File.Delete(tempPath);
            }
            throw;
        }
    }
}
