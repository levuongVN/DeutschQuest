using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DeutschQuest.Api.Auth;
using DeutschQuest.Api.Middleware;
using DeutschQuest.Application.Abstractions;
using DeutschQuest.Application.Contracts;
using DeutschQuest.Application.Services;
using DeutschQuest.Domain.AI;
using DeutschQuest.Domain.Analytics;
using DeutschQuest.Domain.Entities;
using DeutschQuest.Infrastructure.AI;
using DeutschQuest.Infrastructure.Auth;
using DeutschQuest.Infrastructure.Options;
using DeutschQuest.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.AspNetCore.RateLimiting;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Structured logging without sensitive headers or personal payload dumps
builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .Enrich.FromLogContext()
    .WriteTo.Console());

// Request body cap (256 KiB)
builder.WebHost.ConfigureKestrel(k =>
{
    k.Limits.MaxRequestBodySize = 256 * 1024;
});

// Options binding + fail-closed environment validation
builder.Services.Configure<FirebaseOptions>(builder.Configuration.GetSection(FirebaseOptions.SectionName));
builder.Services.Configure<GeminiOptions>(builder.Configuration.GetSection(GeminiOptions.SectionName));
builder.Services.Configure<CorsOptions>(builder.Configuration.GetSection(CorsOptions.SectionName));

var firebaseOpts = builder.Configuration.GetSection(FirebaseOptions.SectionName).Get<FirebaseOptions>() ?? new FirebaseOptions();
firebaseOpts.ValidateOrThrow(builder.Environment.IsProduction());

var corsOpts = builder.Configuration.GetSection(CorsOptions.SectionName).Get<CorsOptions>() ?? new CorsOptions();

builder.Services.AddCors(options =>
{
    options.AddPolicy("ExplicitFrontend", policy =>
    {
        var origins = corsOpts.GetOrigins();
        if (origins.Length > 0)
        {
            policy.WithOrigins(origins)
                .WithHeaders("Authorization", "Content-Type", "X-Device-Id")
                .WithMethods("GET", "POST", "PUT", "OPTIONS");
        }
    });
});

// Rate limiting (120 req/min per IP)
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddFixedWindowLimiter("api-default", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 120;
        opt.QueueLimit = 0;
    });
});

builder.Services.ConfigureHttpJsonOptions(opt =>
{
    opt.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

// Validators & Application services
builder.Services.AddValidatorsFromAssemblyContaining<UpdateSettingsRequestValidator>();
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddSingleton<IFirebaseTokenVerifier, FirebaseAdminTokenVerifier>();

if ((firebaseOpts.UseInMemoryStoreForTests || firebaseOpts.LocalNoFirebaseMode) && !builder.Environment.IsProduction())
{
    builder.Services.AddSingleton<IUserDataStore, InMemoryUserDataStore>();
}
else
{
    builder.Services.AddSingleton<IUserDataStore, FirestoreUserDataStore>();
}

builder.Services.AddScoped<ProfileSettingsService>();
builder.Services.AddScoped<SyncApplicationService>();
builder.Services.AddScoped<BackupRestoreService>();
builder.Services.AddScoped<RetentionPolicyService>();
builder.Services.AddScoped<LearningApplicationService>();
builder.Services.AddScoped<ContentApplicationService>();
builder.Services.AddHttpClient<IAiProvider, GeminiProvider>();
builder.Services.AddSingleton(sp => sp.GetRequiredService<Microsoft.Extensions.Options.IOptions<GeminiOptions>>().Value);
builder.Services.AddSingleton<AiQuotaService>();
builder.Services.AddSingleton<AiResultCache>();
builder.Services.AddScoped<AiGradingService>();
builder.Services.AddScoped<AiAssistantService>();
builder.Services.AddScoped<MistakeBookService>();
builder.Services.AddScoped<AnalyticsAndGamificationService>();

var app = builder.Build();

// Enforce explicit 256 KiB payload size cap across both Kestrel and TestServer/proxies
const long MaxPayloadBytes = 256 * 1024;
app.Use(async (ctx, next) =>
{
    if (ctx.Request.ContentLength.HasValue && ctx.Request.ContentLength.Value > MaxPayloadBytes)
    {
        ctx.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
        await ctx.Response.WriteAsJsonAsync(new Microsoft.AspNetCore.Mvc.ProblemDetails
        {
            Status = StatusCodes.Status413PayloadTooLarge,
            Title = "Payload Too Large",
            Detail = "Kích thước request vượt quá giới hạn cho phép (256 KiB)."
        });
        return;
    }
    await next();
});

app.UseExceptionHandler();
app.UseCors("ExplicitFrontend");
app.UseRateLimiter();

// OpenAPI contract endpoint
app.MapOpenApi("/openapi/v1.json");

// Lightweight liveness health endpoint — NEVER pings Firestore or Gemini!
app.MapGet("/health", (IClock clock) => Results.Ok(new
{
    status = "ok",
    service = "DeutschQuest.Api",
    serverTimeUtc = clock.UtcNow
}));

app.UseMiddleware<FirebaseAuthMiddleware>();

var api = app.MapGroup("/api/v1").RequireRateLimiting("api-default");

// 1. Identity & Profile / Settings
api.MapGet("/me", async (HttpContext ctx, ProfileSettingsService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.GetMeAsync(principal, ct));
});

api.MapGet("/profile/settings", async (HttpContext ctx, ProfileSettingsService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.GetSettingsAsync(principal, ct));
});

api.MapPut("/profile/settings", async (
    HttpContext ctx,
    UpdateSettingsRequest request,
    IValidator<UpdateSettingsRequest> validator,
    ProfileSettingsService svc,
    CancellationToken ct) =>
{
    await validator.ValidateAndThrowAsync(request, ct);
    var principal = ctx.GetVerifiedPrincipal();
    var updated = await svc.UpdateSettingsAsync(principal, request, ct);
    return Results.Ok(updated);
});

// 2. Offline-first Sync Push / Pull / Checkpoint
api.MapPost("/sync/push", async (
    HttpContext ctx,
    SyncPushRequest request,
    IValidator<SyncPushRequest> validator,
    SyncApplicationService svc,
    CancellationToken ct) =>
{
    await validator.ValidateAndThrowAsync(request, ct);
    var principal = ctx.GetVerifiedPrincipal();
    var response = await svc.PushAsync(principal, request, ct);
    return Results.Ok(response);
});

api.MapGet("/sync/pull", async (
    HttpContext ctx,
    string? cursor,
    int? limit,
    int? epoch,
    string? deviceId,
    SyncApplicationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var response = await svc.PullAsync(principal, cursor, limit, epoch, deviceId, ct);
    return Results.Ok(response);
});

api.MapGet("/sync/checkpoint", async (
    HttpContext ctx,
    int? page,
    int? pageSize,
    SyncApplicationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var response = await svc.GetCheckpointAsync(principal, page ?? 1, pageSize ?? 25, ct);
    return Results.Ok(response);
});

// 3. Versioned Backup Export, Dry-run Restore Preview & Confirmed Restore
api.MapGet("/backup/export", async (HttpContext ctx, BackupRestoreService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.ExportAsync(principal, ct));
});

api.MapPost("/backup/preview", async (
    HttpContext ctx,
    RestorePreviewRequest request,
    IValidator<RestorePreviewRequest> validator,
    BackupRestoreService svc,
    CancellationToken ct) =>
{
    await validator.ValidateAndThrowAsync(request, ct);
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.PreviewRestoreAsync(principal, request, ct));
});

api.MapPost("/backup/restore", async (
    HttpContext ctx,
    RestoreExecuteRequest request,
    IValidator<RestoreExecuteRequest> validator,
    BackupRestoreService svc,
    CancellationToken ct) =>
{
    await validator.ValidateAndThrowAsync(request, ct);
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.ExecuteRestoreAsync(principal, request, ct));
});

// 4. Retention & Safe Compaction Status (no TTL, no auto delete)
api.MapGet("/retention/status", async (HttpContext ctx, RetentionPolicyService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.GetStatusAsync(principal, ct));
});

// 5. Phase 5 — Learning Events (Idempotent FSRS Canonical Replay), Review Cards & Deterministic ExerciseGenerator
api.MapPost("/learning/events", async (
    HttpContext ctx,
    RecordLearningEventRequest request,
    IValidator<RecordLearningEventRequest> validator,
    LearningApplicationService svc,
    CancellationToken ct) =>
{
    await validator.ValidateAndThrowAsync(request, ct);
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.RecordEventAsync(principal, request, ct));
});

api.MapGet("/learning/cards", async (HttpContext ctx, LearningApplicationService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.ListCardsAsync(principal.Uid, ct));
});

api.MapPost("/learning/exercises/generate", (
    HttpContext ctx,
    GenerateExercisesRequest request,
    LearningApplicationService svc) =>
{
    _ = ctx.GetVerifiedPrincipal();
    return Results.Ok(svc.GenerateExercises(request));
});

// 6. Phase 6 — Grammar Library, Content Review Workflow (Immutable Published Versions) & Curriculum Mapping
api.MapGet("/content/grammar", async (HttpContext ctx, ContentApplicationService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var lessons = await svc.ListGrammarLessonsAsync(principal.Uid, ct);
    var snapshots = await svc.ListPublishedSnapshotsAsync(principal.Uid, ct);
    return Results.Ok(new { lessons, publishedSnapshots = snapshots });
});

api.MapPost("/content/grammar", async (
    HttpContext ctx,
    UpsertGrammarLessonRequest request,
    ContentApplicationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var lesson = await svc.UpsertDraftAsync(principal, request, ct);
    return Results.Ok(lesson);
});

api.MapPost("/content/grammar/{lessonId}/transition", async (
    HttpContext ctx,
    string lessonId,
    TransitionGrammarStatusRequest request,
    ContentApplicationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var (lesson, snapshot) = await svc.TransitionStatusAsync(principal, lessonId, request.TargetStatus, ct);
    return Results.Ok(new { lesson, snapshot });
});

api.MapGet("/content/curriculum", async (HttpContext ctx, ContentApplicationService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.GetCurriculumAsync(principal.Uid, ct));
});

api.MapPut("/content/curriculum/active", async (
    HttpContext ctx,
    UpdateActiveCurriculumRequest request,
    ContentApplicationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.UpdateActiveCurriculumAsync(principal, request, ct));
});

// 7. Phase 7A — Two-Way Deterministic + Optional Gemini AI Advisory Translation Grading & Mistake Book
api.MapGet("/ai/quota", (HttpContext ctx, AiQuotaService quota, IAiProvider provider) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(quota.GetStatus(principal.Uid, provider));
});

api.MapPost("/translation/evaluate", async (
    HttpContext ctx,
    TranslationEvaluateApiRequest request,
    AiGradingService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.EvaluateAsync(principal, request, ct));
});

api.MapGet("/mistakes", async (HttpContext ctx, MistakeBookService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.ListAsync(principal.Uid, ct));
});

api.MapPost("/mistakes", async (
    HttpContext ctx,
    UpsertMistakeRequest request,
    MistakeBookService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.UpsertAsync(principal, request, ct));
});

// 8. Phase 7B — AI Learning Assistant (10 Intents) & Sentence Analyzer
api.MapPost("/ai/assistant", async (
    HttpContext ctx,
    AssistantApiRequest request,
    AiAssistantService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.AskAssistantAsync(principal, request, ct));
});

api.MapPost("/ai/analyze-sentence", async (
    HttpContext ctx,
    SentenceAnalyzeApiRequest request,
    AiAssistantService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.AnalyzeSentenceAsync(principal, request, ct));
});

// 9. Phase 8 — Learning Analytics, Weakness Detection, Recommendations & Gamification Ledger
api.MapGet("/analytics/overview", async (
    HttpContext ctx,
    double? wWeakness,
    double? wForgetting,
    double? wLevelFit,
    double? wGoal,
    AnalyticsAndGamificationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var weights = (wWeakness.HasValue || wForgetting.HasValue || wLevelFit.HasValue || wGoal.HasValue)
        ? new RecommendationWeights(wWeakness ?? 0.35, wForgetting ?? 0.30, wLevelFit ?? 0.20, wGoal ?? 0.15)
        : null;
    return Results.Ok(await svc.GetOverviewAsync(principal.Uid, weights, ct));
});

api.MapGet("/gamification/profile", async (HttpContext ctx, AnalyticsAndGamificationService svc, CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(new
    {
        profile = await svc.GetGamificationProfileAsync(principal.Uid, ct),
        shopCatalog = GamificationLedger.ShopCatalog
    });
});

api.MapPost("/gamification/shop/buy", async (
    HttpContext ctx,
    BuyShopItemRequest request,
    AnalyticsAndGamificationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    var (ok, error, profile) = await svc.BuyShopItemAsync(principal, request.ItemId, ct);
    return ok ? Results.Ok(profile) : Results.BadRequest(new { error, profile });
});

api.MapPost("/gamification/outfit/equip", async (
    HttpContext ctx,
    EquipOutfitRequest request,
    AnalyticsAndGamificationService svc,
    CancellationToken ct) =>
{
    var principal = ctx.GetVerifiedPrincipal();
    return Results.Ok(await svc.EquipOutfitAsync(principal, request.OutfitId, ct));
});

app.Run();

public partial class Program;
