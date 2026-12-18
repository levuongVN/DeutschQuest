using DeutschQuest.Domain.Entities;
using FluentValidation;

namespace DeutschQuest.Application.Contracts;

public sealed record UpdateSettingsRequest
{
    public string? DisplayName { get; init; }
    public required string Theme { get; init; }
    public required string LearningGoal { get; init; }
    public required int DailyTargetMinutes { get; init; }
    public required bool AnimationsEnabled { get; init; }
    public required bool AudioEnabled { get; init; }
    public required string UiLanguage { get; init; }
    public CurriculumSelection? Curriculum { get; init; }
    public long? BaseRevision { get; init; }
    public string? OperationId { get; init; }
    public string? DeviceId { get; init; }
}

public sealed class UpdateSettingsRequestValidator : AbstractValidator<UpdateSettingsRequest>
{
    private static readonly string[] AllowedThemes = ["light", "dark", "system"];
    private static readonly string[] AllowedLanguages = ["vi", "de", "en"];

    public UpdateSettingsRequestValidator()
    {
        RuleFor(x => x.Theme)
            .NotEmpty()
            .Must(t => AllowedThemes.Contains(t, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Theme chỉ hỗ trợ light, dark hoặc system.");

        RuleFor(x => x.LearningGoal)
            .NotEmpty()
            .MaximumLength(160);

        RuleFor(x => x.DailyTargetMinutes)
            .InclusiveBetween(5, 240);

        RuleFor(x => x.UiLanguage)
            .NotEmpty()
            .Must(l => AllowedLanguages.Contains(l, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Ngôn ngữ giao diện chỉ hỗ trợ vi, de hoặc en.");

        RuleFor(x => x.DisplayName)
            .MaximumLength(100);

        RuleFor(x => x.OperationId)
            .MaximumLength(128);

        RuleFor(x => x.DeviceId)
            .MaximumLength(128);
    }
}

public sealed class SyncOperationValidator : AbstractValidator<SyncOperation>
{
    private static readonly string[] AllowedEntityTypes = ["settings", "profile", "note", "deck", "vocabulary"];

    public SyncOperationValidator()
    {
        RuleFor(x => x.OperationId)
            .NotEmpty()
            .MaximumLength(128)
            .Matches("^[a-zA-Z0-9._:-]+$")
            .WithMessage("operationId chỉ được chứa chữ, số và ký tự . _ : -");

        RuleFor(x => x.DeviceId)
            .NotEmpty()
            .MaximumLength(128);

        RuleFor(x => x.EntityType)
            .NotEmpty()
            .Must(e => AllowedEntityTypes.Contains(e, StringComparer.OrdinalIgnoreCase))
            .WithMessage("entityType không thuộc tập hợp lệ.");

        RuleFor(x => x.EntityId)
            .NotEmpty()
            .MaximumLength(128)
            .Matches("^[a-zA-Z0-9._-]+$");

        RuleFor(x => x.BaseRevision).GreaterThanOrEqualTo(0);
        RuleFor(x => x.SchemaVersion).InclusiveBetween(1, 10);
        RuleFor(x => x.Epoch).GreaterThanOrEqualTo(1);
    }
}

public sealed class SyncPushRequestValidator : AbstractValidator<SyncPushRequest>
{
    public const int MaxBatchSize = 50;

    public SyncPushRequestValidator()
    {
        RuleFor(x => x.DeviceId).NotEmpty().MaximumLength(128);
        RuleFor(x => x.Epoch).GreaterThanOrEqualTo(1);
        RuleFor(x => x.Operations)
            .NotNull()
            .NotEmpty()
            .WithMessage("Danh sách operations không được rỗng.");
        RuleFor(x => x.Operations.Count)
            .LessThanOrEqualTo(MaxBatchSize)
            .WithMessage($"Mỗi lần push tối đa {MaxBatchSize} operations.");
        RuleForEach(x => x.Operations).SetValidator(new SyncOperationValidator());
    }
}

public sealed class RestorePreviewRequestValidator : AbstractValidator<RestorePreviewRequest>
{
    private static readonly string[] AllowedModes = ["merge", "replace"];

    public RestorePreviewRequestValidator()
    {
        RuleFor(x => x.Backup).NotNull();
        RuleFor(x => x.Mode)
            .NotEmpty()
            .Must(m => AllowedModes.Contains(m, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Mode restore chỉ hỗ trợ merge hoặc replace.");
    }
}

public sealed class RestoreExecuteRequestValidator : AbstractValidator<RestoreExecuteRequest>
{
    private static readonly string[] AllowedModes = ["merge", "replace"];

    public RestoreExecuteRequestValidator()
    {
        RuleFor(x => x.Backup).NotNull();
        RuleFor(x => x.Mode)
            .NotEmpty()
            .Must(m => AllowedModes.Contains(m, StringComparer.OrdinalIgnoreCase));
        RuleFor(x => x.Confirmed)
            .Equal(true)
            .WithMessage("Bắt buộc xác nhận tường minh (confirmed=true) trước khi thực thi restore.");
    }
}
