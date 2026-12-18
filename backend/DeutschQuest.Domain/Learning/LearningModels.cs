using System.Text.Json.Serialization;

namespace DeutschQuest.Domain.Learning;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum LearningSkill
{
    Meaning,
    Spelling,
    Article,
    Plural,
    Conjugation,
    Listening,
    Sentence
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum FsrsRating
{
    Again = 1,
    Hard = 2,
    Good = 3,
    Easy = 4
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum FsrsState
{
    New,
    Learning,
    Review,
    Relearning
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ExerciseMode
{
    Flashcard,
    McqDeToVi,
    McqViToDe,
    Article,
    Plural,
    Spelling,
    ConjugationPraesens,
    AuxiliaryHabenSein,
    PartizipII,
    Cloze,
    Sentence
}

public sealed record FsrsCardState
{
    public const string CurrentAlgorithmVersion = "fsrs-5-ref-v1";

    public required string CardId { get; init; } // "{wordId}::{skill}"
    public required string WordId { get; init; }
    public required LearningSkill Skill { get; init; }
    public FsrsState State { get; init; } = FsrsState.New;
    public double Stability { get; init; } = 0.0;
    public double Difficulty { get; init; } = 0.0;
    public int Reps { get; init; } = 0;
    public int Lapses { get; init; } = 0;
    public double ElapsedDays { get; init; } = 0.0;
    public int ScheduledDays { get; init; } = 0;
    public DateTimeOffset DueAtUtc { get; init; }
    public DateTimeOffset? LastReviewAtUtc { get; init; }
    public string AlgorithmVersion { get; init; } = CurrentAlgorithmVersion;
    public long Revision { get; init; } = 0;

    public static string BuildCardId(string wordId, LearningSkill skill) =>
        $"{wordId.Trim()}::{skill.ToString().ToLowerInvariant()}";

    public static FsrsCardState CreateNew(string wordId, LearningSkill skill, DateTimeOffset nowUtc) => new()
    {
        CardId = BuildCardId(wordId, skill),
        WordId = wordId.Trim(),
        Skill = skill,
        State = FsrsState.New,
        DueAtUtc = nowUtc,
        AlgorithmVersion = CurrentAlgorithmVersion
    };
}

public sealed record LearningEvent
{
    public required string EventId { get; init; }
    public required string DeviceId { get; init; }
    public required string WordId { get; init; }
    public required LearningSkill Skill { get; init; }
    public required ExerciseMode Mode { get; init; }
    public required FsrsRating Rating { get; init; }
    public required string Outcome { get; init; } // "correct" | "incorrect" | "needs_review"
    public int HintsUsed { get; init; } = 0;
    public required DateTimeOffset OccurredAtUtc { get; init; }
    public DateTimeOffset ReceivedAtUtc { get; init; }
    public string ContentVersion { get; init; } = "personal-v1";
    public string GenerationVersion { get; init; } = ExerciseGenerator.CurrentGenerationVersion;
    public string Reliability { get; init; } = "confirmed"; // "confirmed" | "self_assessed"
    public string? UserAnswer { get; init; }
    public string? ExpectedAnswer { get; init; }
}

public sealed record StudyVocabItem
{
    public required string WordId { get; init; }
    public required string DeckId { get; init; }
    public required string Lemma { get; init; }
    public string? Article { get; init; } // "der" | "die" | "das" | "Pl."
    public string? Plural { get; init; }
    public required string Pos { get; init; } // "noun" | "verb" | "adj" | "phrase"
    public string Level { get; init; } = "A1";
    public required string MeaningVi { get; init; }
    public List<string> AcceptedVariants { get; init; } = [];
    public List<string> Synonyms { get; init; } = [];
    public string? ExampleDe { get; init; }
    public string? ExampleVi { get; init; }
    public Dictionary<string, string>? ConjugationPraesens { get; init; } // e.g. du -> sprichst
    public string? PartizipII { get; init; }
    public string? Auxiliary { get; init; } // "haben" | "sein"
    public string ReviewProvenance { get; init; } = "Personal"; // "Personal" | "Reviewed" | "Imported" | "Draft"
    public string ContentVersion { get; init; } = "personal-v1";
}

public sealed record GeneratedExercise
{
    public required string ExerciseId { get; init; }
    public required string WordId { get; init; }
    public required LearningSkill Skill { get; init; }
    public required ExerciseMode Mode { get; init; }
    public required string Prompt { get; init; }
    public string? SubPrompt { get; init; }
    public required string ExpectedAnswer { get; init; }
    public List<string> AcceptedAnswers { get; init; } = [];
    public List<string>? Choices { get; init; }
    public string ContentVersion { get; init; } = "personal-v1";
    public string GenerationVersion { get; init; } = ExerciseGenerator.CurrentGenerationVersion;
}
