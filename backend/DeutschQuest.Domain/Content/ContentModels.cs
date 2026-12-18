namespace DeutschQuest.Domain.Content;

public enum ContentReviewStatus
{
    Draft,
    Reviewed,
    Published,
    Rejected
}

public sealed record GrammarExerciseItem(
    string ExerciseId,
    string Prompt,
    IReadOnlyList<string> Options,
    int CorrectIndex,
    string ExplanationVi,
    string? HintVi = null);

public sealed record GrammarExampleItem(
    string De,
    string Vi,
    string? NoteVi = null);

public sealed record GrammarLessonRecord(
    string LessonId,
    string Title,
    string SubtitleVi,
    string Level,
    string TopicTag,
    string CaseTag,
    string Formula,
    string SummaryVi,
    string MarkdownBody,
    IReadOnlyList<string> TableHeaders,
    IReadOnlyList<IReadOnlyList<string>> TableRows,
    IReadOnlyList<GrammarExampleItem> Examples,
    IReadOnlyList<string> ExceptionsVi,
    string CommonMistakeVi,
    IReadOnlyList<GrammarExerciseItem> Exercises,
    IReadOnlyList<string> KapitelIds,
    ContentReviewStatus Status,
    int Revision,
    int? PublishedVersion,
    string License,
    string SourceAttribution,
    DateTimeOffset UpdatedAtUtc);

public sealed record GrammarPublishedSnapshot(
    string SnapshotKey,
    string LessonId,
    int PublishedVersion,
    string ContentHash,
    GrammarLessonRecord Snapshot,
    DateTimeOffset PublishedAtUtc);

public sealed record CurriculumVolumeInfo(
    string VolumeId,
    string Level,
    string Label,
    string? Isbn,
    int KapitelCount,
    string MappingStatus,
    bool IsIndependentTrack);

public sealed record CurriculumEditionInfo(
    string EditionId,
    string TextbookName,
    string EditionLabel,
    string MappingStatus,
    IReadOnlyList<CurriculumVolumeInfo> Volumes);

public sealed record UserCurriculumState(
    string EditionId,
    string VolumeId,
    string ActiveKapitelId,
    IReadOnlyList<string> LearnedKapitelIds,
    string MappingStatus,
    DateTimeOffset UpdatedAtUtc);
