namespace DeutschQuest.DataProcessor.Adapters;

public sealed record RawForm
{
    public required string Form { get; init; }
    public List<string> Tags { get; init; } = [];
}

public sealed record RawExample
{
    public required string Text { get; init; }
    public string? Translation { get; init; }
}

public sealed record RawSense
{
    public List<string> Glosses { get; init; } = [];
    public List<string> Tags { get; init; } = [];
    public bool IsFormOf { get; init; }
    public List<string> FormOfTargets { get; init; } = [];
    public List<RawExample> Examples { get; init; } = [];
}

public sealed record RawWiktionaryEntry
{
    public required string SourceId { get; init; }
    public required string RecordLocator { get; init; }
    public required string Word { get; init; }
    public required string LangCode { get; init; }
    public required string Pos { get; init; }
    public required string GlossLanguage { get; init; }
    public List<string> Ipa { get; init; } = [];
    public List<RawForm> Forms { get; init; } = [];
    public List<RawSense> Senses { get; init; } = [];
}

public sealed record TabularRow
{
    public required int RowNumber { get; init; }
    public required IReadOnlyDictionary<string, string> Columns { get; init; }
}
