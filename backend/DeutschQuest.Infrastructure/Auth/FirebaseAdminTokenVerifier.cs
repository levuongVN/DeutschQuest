using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Exceptions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Infrastructure.Options;
using FirebaseAdmin;
using FirebaseAdmin.Auth;
using Google.Apis.Auth.OAuth2;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DeutschQuest.Infrastructure.Auth;

public sealed class FirebaseAdminTokenVerifier : IFirebaseTokenVerifier
{
    private static readonly object InitLock = new();
    private readonly FirebaseAuth _auth;
    private readonly ILogger<FirebaseAdminTokenVerifier> _logger;

    public FirebaseAdminTokenVerifier(
        IOptions<FirebaseOptions> options,
        ILogger<FirebaseAdminTokenVerifier> logger)
    {
        _logger = logger;
        var opts = options.Value;
        var appName = $"dq-{opts.ProjectId}-{(opts.AllowEmulator ? "emu" : "prod")}";

        FirebaseApp app;
        lock (InitLock)
        {
            app = FirebaseApp.GetInstance(appName) ?? FirebaseApp.Create(new AppOptions
            {
                ProjectId = opts.ProjectId,
                Credential = (opts.AllowEmulator || opts.LocalNoFirebaseMode)
                    ? GoogleCredential.FromAccessToken("emulator-unused-token")
                    : GoogleCredential.GetApplicationDefault()
            }, appName);
        }

        _auth = FirebaseAuth.GetAuth(app);
    }

    public async Task<AuthenticatedPrincipal> VerifyIdTokenAsync(string idToken, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(idToken))
        {
            throw new UnauthorizedPrincipalException("Thiếu Bearer ID token.");
        }

        try
        {
            var decoded = await _auth.VerifyIdTokenAsync(idToken, checkRevoked: false, ct);
            if (string.IsNullOrWhiteSpace(decoded.Uid))
            {
                throw new UnauthorizedPrincipalException("Token không chứa UID hợp lệ.");
            }

            decoded.Claims.TryGetValue("email", out var emailObj);
            decoded.Claims.TryGetValue("name", out var nameObj);
            decoded.Claims.TryGetValue("email_verified", out var verifiedObj);

            return new AuthenticatedPrincipal(
                Uid: decoded.Uid,
                Email: emailObj?.ToString(),
                DisplayName: nameObj?.ToString(),
                EmailVerified: verifiedObj is true);
        }
        catch (FirebaseAuthException ex)
        {
            _logger.LogWarning("Firebase ID token verification failed with error code {ErrorCode}", ex.AuthErrorCode);
            throw new UnauthorizedPrincipalException("Token xác thực không hợp lệ hoặc đã hết hạn.");
        }
    }
}
