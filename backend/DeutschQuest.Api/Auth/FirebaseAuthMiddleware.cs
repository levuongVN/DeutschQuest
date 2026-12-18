using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Exceptions;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Infrastructure.Options;
using Microsoft.Extensions.Options;

namespace DeutschQuest.Api.Auth;

public static class HttpContextPrincipalExtensions
{
    private const string PrincipalKey = "__dq_verified_principal";

    public static void SetVerifiedPrincipal(this HttpContext ctx, AuthenticatedPrincipal principal) =>
        ctx.Items[PrincipalKey] = principal;

    public static AuthenticatedPrincipal GetVerifiedPrincipal(this HttpContext ctx) =>
        ctx.Items.TryGetValue(PrincipalKey, out var value) && value is AuthenticatedPrincipal principal
            ? principal
            : throw new UnauthorizedPrincipalException("Chưa xác thực danh tính người dùng.");
}

public sealed class FirebaseAuthMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(
        HttpContext context,
        IOptions<FirebaseOptions> options,
        IHostEnvironment environment)
    {
        if (!context.Request.Path.StartsWithSegments("/api/v1", StringComparison.OrdinalIgnoreCase))
        {
            await next(context);
            return;
        }

        // Allow CORS preflight
        if (HttpMethods.IsOptions(context.Request.Method))
        {
            await next(context);
            return;
        }

        // Explicit local single-user mode (STRICTLY non-Production only; Production fails closed in ValidateOrThrow)
        if (!environment.IsProduction() && options.Value.LocalNoFirebaseMode)
        {
            context.SetVerifiedPrincipal(new AuthenticatedPrincipal("guest-local", "local@deutschquest.local", "Local Learner", true));
            await next(context);
            return;
        }

        var authHeader = context.Request.Headers.Authorization.ToString();
        if (string.IsNullOrWhiteSpace(authHeader) ||
            !authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedPrincipalException("Thiếu header Authorization dạng Bearer token.");
        }

        var token = authHeader["Bearer ".Length..].Trim();
        if (string.IsNullOrWhiteSpace(token))
        {
            throw new UnauthorizedPrincipalException("Bearer token rỗng.");
        }

        var tokenVerifier = context.RequestServices.GetRequiredService<IFirebaseTokenVerifier>();
        var principal = await tokenVerifier.VerifyIdTokenAsync(token, context.RequestAborted);
        var allowlist = options.Value.GetAllowedUidSet();

        // Fail closed: if allowlist is empty or does not contain principal.Uid -> 403 Forbidden
        if (allowlist.Count == 0 || !allowlist.Contains(principal.Uid))
        {
            throw new ForbiddenPrincipalException("Tài khoản này chưa nằm trong danh sách UID được phép truy cập DeutschQuest.");
        }

        context.SetVerifiedPrincipal(principal);
        await next(context);
    }
}
