using System.Net.Http.Json;
using System.Text.Json;
using DeutschQuest.Domain.AI;
using Microsoft.Extensions.Options;

namespace DeutschQuest.Infrastructure.AI;

/// <summary>
/// Mandatory real Gemini Free Tier HTTP provider (Google Generative Language REST API).
/// - API key is backend-only (sent via x-goog-api-key header, NEVER in URL query string or logs).
/// - Strict timeout, structured JSON responseMimeType, zero tool calls, fail-closed (no paid fallback).
/// </summary>
public sealed class GeminiProvider(HttpClient httpClient, IOptions<GeminiOptions> optionsAccessor) : IAiProvider
{
    private readonly GeminiOptions _options = optionsAccessor.Value;

    public bool IsConfigured =>
        _options.Enabled &&
        !string.IsNullOrWhiteSpace(ResolveApiKey());

    public string ModelName => string.IsNullOrWhiteSpace(_options.Model) ? "gemini-flash-lite-latest" : _options.Model.Trim();

    private string? ResolveApiKey()
    {
        if (!string.IsNullOrWhiteSpace(_options.ApiKey)) return _options.ApiKey.Trim();
        var envKey = Environment.GetEnvironmentVariable("GEMINI_API_KEY");
        return string.IsNullOrWhiteSpace(envKey) ? null : envKey.Trim();
    }

    public async Task<AiRawProviderResult> GenerateStructuredJsonAsync(
        string systemInstruction,
        string userPrompt,
        CancellationToken ct)
    {
        var apiKey = ResolveApiKey();
        if (!_options.Enabled || string.IsNullOrWhiteSpace(apiKey))
        {
            return new AiRawProviderResult(
                Success: false,
                RawJsonText: null,
                HttpStatusCode: 503,
                ErrorCode: "AI_NOT_CONFIGURED",
                ErrorMessage: "Gemini API chưa được cấu hình trên máy chủ (đang chạy chế độ chấm xác định 0 VND).");
        }

        var baseUrl = _options.BaseUrl.TrimEnd('/');
        var candidateModels = new[] { ModelName, "gemini-3.1-flash-lite", "gemini-3.1-flash-lite-preview", "gemini-flash-lite-latest" }
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(3)
            .ToArray();

        var payload = new
        {
            systemInstruction = new
            {
                parts = new[] { new { text = systemInstruction } }
            },
            contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new[] { new { text = userPrompt } }
                }
            },
            generationConfig = new
            {
                temperature = 0.1,
                maxOutputTokens = 1200,
                responseMimeType = "application/json"
            }
        };

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(_options.TimeoutSeconds, 3, 30)));

        try
        {
            for (var attempt = 0; attempt < candidateModels.Length; attempt++)
            {
                var model = candidateModels[attempt];
                var endpoint = $"{baseUrl}/models/{Uri.EscapeDataString(model)}:generateContent";

                using var req = new HttpRequestMessage(HttpMethod.Post, endpoint)
                {
                    Content = JsonContent.Create(payload)
                };
                req.Headers.Add("x-goog-api-key", apiKey);

                using var resp = await httpClient.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, timeoutCts.Token);
                var body = await resp.Content.ReadAsStringAsync(timeoutCts.Token);

                if (!resp.IsSuccessStatusCode)
                {
                    var status = (int)resp.StatusCode;
                    // Automatic Free-Tier model failover on transient 503/404 capacity blips (0 VND, no paid fallback)
                    if ((status == 503 || status == 404) && attempt < candidateModels.Length - 1)
                    {
                        await Task.Delay(350, timeoutCts.Token);
                        continue;
                    }
                    var code = status == 429 ? "AI_RATE_LIMITED" : status == 403 ? "AI_FORBIDDEN" : "AI_HTTP_ERROR";
                    return new AiRawProviderResult(false, null, status, code, $"Gemini HTTP {status}");
                }

                using var doc = JsonDocument.Parse(body);
                var text = doc.RootElement
                    .GetProperty("candidates")[0]
                    .GetProperty("content")
                    .GetProperty("parts")[0]
                    .GetProperty("text")
                    .GetString();

                return new AiRawProviderResult(true, text, 200, null, null);
            }

            return new AiRawProviderResult(false, null, 503, "AI_HTTP_ERROR", "Gemini HTTP 503");
        }
        catch (OperationCanceledException)
        {
            return new AiRawProviderResult(false, null, 504, "AI_TIMEOUT", "Quá thời gian chờ phản hồi Gemini.");
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or KeyNotFoundException or IndexOutOfRangeException)
        {
            return new AiRawProviderResult(false, null, 502, "AI_PROVIDER_ERROR", "Không thể đọc phản hồi từ Gemini.");
        }
    }
}
