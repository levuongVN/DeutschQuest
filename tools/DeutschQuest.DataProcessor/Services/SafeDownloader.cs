using System.Net;
using System.Security.Cryptography;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Services;

public sealed record DownloadResult
{
    public required string SourceId { get; init; }
    public required string Url { get; init; }
    public required string FinalUrl { get; init; }
    public required string DestinationPath { get; init; }
    public required long BytesDownloaded { get; init; }
    public required string Sha256 { get; init; }
    public required bool ChecksumVerified { get; init; }
    public required bool DryRun { get; init; }
}

/// <summary>
/// Safe streaming downloader with HTTPS enforcement, per-hop redirect allowlist validation,
/// overall download timeout, cancellation, size cap, pre-commit SHA-256 verification,
/// and atomic temp-file rename (never overwrites an existing valid snapshot on failure).
/// </summary>
public sealed class SafeDownloader
{
    public static readonly HashSet<string> AllowedHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "kaikki.org",
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "huggingface.co",
        "cdn-lfs.hf.co",
        "downloads.tatoeba.org",
        "downloads.sourceforge.net"
    };

    public long MaxBytes { get; init; } = 250L * 1024 * 1024;
    public TimeSpan Timeout { get; init; } = TimeSpan.FromMinutes(3);
    public int MaxRedirects { get; init; } = 5;

    public static Uri ValidateUrl(string url)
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
        return uri;
    }

    public async Task<DownloadResult> DownloadAsync(
        SourceDescriptor source,
        string outputDir,
        bool dryRun,
        HttpMessageHandler? handler = null,
        bool verifyExpectedChecksum = true,
        CancellationToken ct = default)
    {
        if (source.PermissionStatus is PermissionStatus.BlockedRedistribution or PermissionStatus.ReferenceOnly)
        {
            throw new InvalidOperationException(
                $"Nguồn {source.Id} ({source.PermissionStatus}) bị chặn tải tự động theo chính sách bản quyền.");
        }

        return await DownloadFileAsync(
            source.Id,
            source.OfficialUrl,
            source.FileName,
            outputDir,
            verifyExpectedChecksum ? source.ExpectedSha256 : null,
            verifyExpectedChecksum ? source.ExpectedBytes : 0,
            dryRun,
            handler,
            ct);
    }

    public async Task<DownloadResult> DownloadFileAsync(
        string sourceId,
        string url,
        string fileName,
        string outputDir,
        string? expectedSha256,
        long expectedBytes,
        bool dryRun,
        HttpMessageHandler? handler = null,
        CancellationToken ct = default)
    {
        var currentUri = ValidateUrl(url);
        var safeName = Path.GetFileName(fileName);
        if (string.IsNullOrWhiteSpace(safeName))
        {
            throw new InvalidOperationException($"Nguồn {sourceId} không có tên tệp snapshot hợp lệ.");
        }

        var destPath = Path.Combine(outputDir, safeName);
        if (dryRun)
        {
            return new DownloadResult
            {
                SourceId = sourceId,
                Url = url,
                FinalUrl = currentUri.AbsoluteUri,
                DestinationPath = destPath,
                BytesDownloaded = 0,
                Sha256 = "",
                ChecksumVerified = false,
                DryRun = true
            };
        }

        Directory.CreateDirectory(outputDir);
        var tempPath = destPath + ".tmp." + Guid.NewGuid().ToString("N")[..8];

        using var overallCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        overallCts.CancelAfter(Timeout);
        var token = overallCts.Token;

        HttpMessageHandler effectiveHandler;
        var disposeHandler = false;
        if (handler is null)
        {
            effectiveHandler = new HttpClientHandler { AllowAutoRedirect = false };
            disposeHandler = true;
        }
        else
        {
            effectiveHandler = handler;
        }

        try
        {
            using var client = new HttpClient(effectiveHandler, disposeHandler);
            client.Timeout = System.Threading.Timeout.InfiniteTimeSpan; // Enforced holistically via overallCts
            client.DefaultRequestHeaders.UserAgent.ParseAdd("DeutschQuest-DataProcessor/1.1");

            using var response = await SendWithValidatedRedirectsAsync(client, currentUri, token);
            var finalUrl = response.RequestMessage?.RequestUri?.AbsoluteUri ?? currentUri.AbsoluteUri;

            if (!response.IsSuccessStatusCode)
            {
                throw new HttpRequestException(
                    $"Tải nguồn {sourceId} thất bại với HTTP {(int)response.StatusCode} ({response.ReasonPhrase}).");
            }

            if (response.Content.Headers.ContentLength is long contentLen && contentLen > MaxBytes)
            {
                throw new InvalidOperationException($"Kích thước tệp ({contentLen} bytes) vượt giới hạn {MaxBytes} bytes.");
            }

            long totalBytes = 0;
            using var hasher = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);

            await using (var remoteStream = await response.Content.ReadAsStreamAsync(token))
            await using (var fileStream = new FileStream(tempPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 65536, useAsync: true))
            {
                var buffer = new byte[65536];
                int read;
                while ((read = await remoteStream.ReadAsync(buffer, token)) > 0)
                {
                    totalBytes += read;
                    if (totalBytes > MaxBytes)
                    {
                        throw new InvalidOperationException($"Tải xuống vượt quá giới hạn kích thước {MaxBytes} bytes.");
                    }
                    hasher.AppendData(buffer, 0, read);
                    await fileStream.WriteAsync(buffer.AsMemory(0, read), token);
                }
                await fileStream.FlushAsync(token);
            }

            var actualSha = Convert.ToHexString(hasher.GetHashAndReset()).ToLowerInvariant();
            var verified = false;

            if (expectedBytes > 0 && totalBytes != expectedBytes)
            {
                throw new InvalidDataException(
                    $"Kích thước snapshot tải về cho {sourceId} ({totalBytes} bytes) khác kỳ vọng ({expectedBytes} bytes). " +
                    "Không ghi đè snapshot hiện có; cần chạy audit mới nếu nguồn upstream đã thay đổi.");
            }

            if (!string.IsNullOrWhiteSpace(expectedSha256))
            {
                if (!string.Equals(actualSha, expectedSha256, StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidDataException(
                        $"SHA-256 snapshot tải về cho {sourceId} ({actualSha}) không khớp kỳ vọng ({expectedSha256}). " +
                        "Không ghi đè snapshot hiện có; cần chạy audit mới.");
                }
                verified = true;
            }

            File.Move(tempPath, destPath, overwrite: true);

            return new DownloadResult
            {
                SourceId = sourceId,
                Url = url,
                FinalUrl = finalUrl,
                DestinationPath = destPath,
                BytesDownloaded = totalBytes,
                Sha256 = actualSha,
                ChecksumVerified = verified,
                DryRun = false
            };
        }
        catch
        {
            if (File.Exists(tempPath))
            {
                try { File.Delete(tempPath); } catch { /* ignore cleanup error */ }
            }
            throw;
        }
    }

    private async Task<HttpResponseMessage> SendWithValidatedRedirectsAsync(
        HttpClient client,
        Uri initialUri,
        CancellationToken ct)
    {
        var currentUri = initialUri;
        for (var hop = 0; hop <= MaxRedirects; hop++)
        {
            ValidateUrl(currentUri.AbsoluteUri);
            using var req = new HttpRequestMessage(HttpMethod.Get, currentUri);
            var response = await client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);

            if (IsRedirect(response.StatusCode))
            {
                var location = response.Headers.Location;
                response.Dispose();

                if (location is null)
                {
                    throw new InvalidOperationException("Phản hồi redirect thiếu header Location.");
                }
                if (hop == MaxRedirects)
                {
                    throw new InvalidOperationException($"Vượt quá số lần redirect tối đa ({MaxRedirects}).");
                }

                var nextUri = location.IsAbsoluteUri ? location : new Uri(currentUri, location);
                ValidateUrl(nextUri.AbsoluteUri);
                currentUri = nextUri;
                continue;
            }

            return response;
        }

        throw new InvalidOperationException("Không thể hoàn tất chuỗi redirect.");
    }

    private static bool IsRedirect(HttpStatusCode code) => code is
        HttpStatusCode.MovedPermanently or
        HttpStatusCode.Found or
        HttpStatusCode.SeeOther or
        HttpStatusCode.TemporaryRedirect or
        HttpStatusCode.PermanentRedirect;
}
