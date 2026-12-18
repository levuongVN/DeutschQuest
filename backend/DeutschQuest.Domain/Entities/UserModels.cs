namespace DeutschQuest.Domain.Entities;

public sealed record AuthenticatedPrincipal(
    string Uid,
    string? Email,
    string? DisplayName,
    bool EmailVerified);

/// <summary>
/// Curriculum selection contract (P03-05).
/// Edition/ISBN remains explicitly unverified until confirmed by owner; never invents textbook metadata.
/// </summary>
public sealed record CurriculumSelection
{
    public string Track { get; init; } = "self-authored-alpha";
    public string? TextbookSeries { get; init; }
    public string? Edition { get; init; }
    public string? Isbn { get; init; }
    public bool EditionVerified { get; init; } = false;
    public string ActiveLevel { get; init; } = "A1";
    public string ActiveTopicId { get; init; } = "a1-tu-gioi-thieu";
}

public sealed record UserSettings
{
    public const int CurrentSchemaVersion = 1;

    public string EntityId { get; init; } = "main";
    public int SchemaVersion { get; init; } = CurrentSchemaVersion;
    public long Revision { get; init; } = 0;
    public bool Deleted { get; init; } = false;
    public DateTimeOffset UpdatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public string DisplayName { get; init; } = "";
    public string Theme { get; init; } = "system"; // light | dark | system
    public string LearningGoal { get; init; } = "Ausbildung tại Đức (A1 → B2)";
    public int DailyTargetMinutes { get; init; } = 20;
    public bool AnimationsEnabled { get; init; } = true;
    public bool AudioEnabled { get; init; } = true;
    public string UiLanguage { get; init; } = "vi";
    public CurriculumSelection Curriculum { get; init; } = new();
}

public sealed record UserProfileResponse
{
    public required string Uid { get; init; }
    public string? Email { get; init; }
    public required string DisplayName { get; init; }
    public required UserSettings Settings { get; init; }
    public required int CurrentEpoch { get; init; }
    public required int MinAcceptedEpoch { get; init; }
    public required DateTimeOffset ServerTimeUtc { get; init; }
}
