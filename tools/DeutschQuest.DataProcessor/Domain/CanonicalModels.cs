using System.Text.Json.Serialization;

namespace DeutschQuest.DataProcessor.Domain;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ReviewStatus
{
    Imported,
    Draft,
    InReview,
    Reviewed,
    Published,
    Rejected
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum GlossCoverageStatus
{
    Present,
    MissingVietnamese,
    EnglishFallbackOnly,
    GermanDefinitionOnly
}

public sealed record ReviewProvenance
{
    public required string Reviewer { get; init; }
    public required string Role { get; init; }
    public required string Method { get; init; }
    public required string ReviewedAt { get; init; }
    public required int Revision { get; init; }
    public required string Decision { get; init; }
    public string? Notes { get; init; }
}

public sealed record SourceRef
{
    public required string SourceId { get; init; }
    public required string SnapshotSha256 { get; init; }
    public required string RecordLocator { get; init; }
    public required string Attribution { get; init; }
    public required string License { get; init; }
    public required string LicenseGroup { get; init; }
}

public sealed record GlossEntry
{
    public required string Language { get; init; }
    public required string Text { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? Provenance { get; init; }
}

public sealed record ExampleEntry
{
    public string? SentenceId { get; init; }
    public required string GermanText { get; init; }
    public string? TranslationText { get; init; }
    public string? TranslationLanguage { get; init; }
    public required string SourceId { get; init; }
    public required string License { get; init; }
    public required string Attribution { get; init; }
}

public sealed record MorphologyInfo
{
    public string? Gender { get; init; }
    public string? Article { get; init; }
    public List<string> Plurals { get; init; } = [];
    public string? Auxiliary { get; init; }
    public string? Praeteritum { get; init; }
    public string? PartizipII { get; init; }
    public string? Comparative { get; init; }
    public string? Superlative { get; init; }
}

public sealed record SenseRecord
{
    public required string SenseId { get; init; }
    public required string LexemeId { get; init; }
    public required int SenseIndex { get; init; }
    public required List<GlossEntry> Glosses { get; init; }
    public required GlossCoverageStatus GlossStatus { get; init; }
    public List<ExampleEntry> Examples { get; init; } = [];
    public required List<SourceRef> SourceRefs { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? ReviewProvenance { get; init; }
}

public sealed record FormRecord
{
    public required string FormId { get; init; }
    public required string LexemeId { get; init; }
    public required string FormNfc { get; init; }
    public required string SearchCasefold { get; init; }
    public required string SearchUmlautFold { get; init; }
    public required List<string> Features { get; init; }
    public required int Rank { get; init; }
    public required string SourceId { get; init; }
}

public sealed record LexemeRecord
{
    public required string LexemeId { get; init; }
    public required string SourceId { get; init; }
    public required string LemmaDisplay { get; init; }
    public required string LemmaNfc { get; init; }
    public required string Language { get; init; }
    public required string Pos { get; init; }
    public required int HomographIndex { get; init; }
    public required string SearchCasefold { get; init; }
    public required string SearchUmlautFold { get; init; }
    public required string LicenseGroup { get; init; }
    public required string Layer { get; init; }
    public List<string> Ipa { get; init; } = [];
    public MorphologyInfo? Morphology { get; init; }
    public required List<SenseRecord> Senses { get; init; }
    public required List<SourceRef> SourceRefs { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
    public ReviewProvenance? ReviewProvenance { get; init; }
}

public sealed record FormIndexEntry
{
    public required string LexemeId { get; init; }
    public required string FormNfc { get; init; }
    public required List<string> Features { get; init; }
    public required string SourceId { get; init; }
    public required int Rank { get; init; }
}

public sealed record SentencePairRecord
{
    public required string PairId { get; init; }
    public required string DeSentenceId { get; init; }
    public required string DeText { get; init; }
    public required string DeOwner { get; init; }
    public required string ViSentenceId { get; init; }
    public required string ViText { get; init; }
    public required string ViOwner { get; init; }
    public required string License { get; init; }
    public required string LicenseGroup { get; init; }
    public required string Attribution { get; init; }
    public required ReviewStatus ReviewStatus { get; init; }
}

public sealed record ConflictRecord
{
    public required string ConflictId { get; init; }
    public required string LemmaNfc { get; init; }
    public required string Pos { get; init; }
    public required string Field { get; init; }
    public required string SourceA { get; init; }
    public required string ValueA { get; init; }
    public required string SourceB { get; init; }
    public required string ValueB { get; init; }
    public required string Resolution { get; init; }
}

public sealed record RejectRecord
{
    public required string SourceId { get; init; }
    public required string RecordLocator { get; init; }
    public required string ReasonCode { get; init; }
    public required string Message { get; init; }
    public string? SampleExcerpt { get; init; }
}
