namespace DeutschQuest.Domain.Learning;

/// <summary>
/// 100% deterministic, zero-AI ExerciseGenerator (V2 P05-03).
/// Rules:
/// - ONLY uses Reviewed or Personal study items (never grades from Imported or Draft).
/// - NEVER fabricates missing morphology (article, plural, conjugation, auxiliary, Partizip II).
/// - Distractors come from same POS/level, exclude synonyms/accepted variants, guarantee single-choice uniqueness,
///   and skip MCQ cleanly if distractor pool &lt; 3.
/// - Reproducible stable order per (seed, generationVersion, contentVersion); no duplicate items per session.
/// </summary>
public static class ExerciseGenerator
{
    public const string CurrentGenerationVersion = "exgen-v1.0.0";
    private static readonly string[] Articles = ["der", "die", "das"];
    private static readonly string[] Auxiliaries = ["haben", "sein"];

    public static bool IsEligibleForGrading(StudyVocabItem item) =>
        string.Equals(item.ReviewProvenance, "Reviewed", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(item.ReviewProvenance, "Personal", StringComparison.OrdinalIgnoreCase);

    public static List<GeneratedExercise> GenerateSession(
        IReadOnlyList<StudyVocabItem> pool,
        ExerciseMode mode,
        int seed,
        int maxCount = 10)
    {
        var eligible = pool
            .Where(IsEligibleForGrading)
            .GroupBy(i => i.WordId, StringComparer.Ordinal)
            .Select(g => g.First())
            .OrderBy(i => i.WordId, StringComparer.Ordinal)
            .ToList();

        var rng = new DeterministicRng(seed);
        var shuffled = ShuffleDeterministic(eligible, rng);
        var output = new List<GeneratedExercise>();

        foreach (var item in shuffled)
        {
            if (output.Count >= maxCount) break;
            var ex = TryBuildExercise(item, eligible, mode, rng);
            if (ex is not null)
            {
                output.Add(ex);
            }
        }

        return output;
    }

    private static GeneratedExercise? TryBuildExercise(
        StudyVocabItem item,
        IReadOnlyList<StudyVocabItem> pool,
        ExerciseMode mode,
        DeterministicRng rng)
    {
        return mode switch
        {
            ExerciseMode.Flashcard => new GeneratedExercise
            {
                ExerciseId = $"ex-{mode}-{item.WordId}",
                WordId = item.WordId,
                Skill = LearningSkill.Meaning,
                Mode = mode,
                Prompt = string.IsNullOrWhiteSpace(item.Article) ? item.Lemma : $"{item.Article} {item.Lemma}",
                SubPrompt = item.Pos,
                ExpectedAnswer = item.MeaningVi,
                AcceptedAnswers = [item.MeaningVi, .. item.AcceptedVariants],
                ContentVersion = item.ContentVersion
            },

            ExerciseMode.McqDeToVi => TryBuildMcq(item, pool, deToVi: true, rng),
            ExerciseMode.McqViToDe => TryBuildMcq(item, pool, deToVi: false, rng),

            ExerciseMode.Article => TryBuildArticle(item),
            ExerciseMode.Plural => TryBuildPlural(item),
            ExerciseMode.Spelling => new GeneratedExercise
            {
                ExerciseId = $"ex-{mode}-{item.WordId}",
                WordId = item.WordId,
                Skill = LearningSkill.Spelling,
                Mode = mode,
                Prompt = item.MeaningVi,
                SubPrompt = $"Gõ chính tả tiếng Đức ({item.Pos})",
                ExpectedAnswer = item.Lemma,
                AcceptedAnswers = [item.Lemma, .. (string.IsNullOrWhiteSpace(item.Article) ? [] : new[] { $"{item.Article} {item.Lemma}" })],
                ContentVersion = item.ContentVersion
            },
            ExerciseMode.ConjugationPraesens => TryBuildConjugation(item, rng),
            ExerciseMode.AuxiliaryHabenSein => TryBuildAuxiliary(item),
            ExerciseMode.PartizipII => TryBuildPartizipII(item),
            ExerciseMode.Cloze => TryBuildCloze(item),
            ExerciseMode.Sentence => TryBuildSentence(item),
            _ => null
        };
    }

    private static GeneratedExercise? TryBuildMcq(
        StudyVocabItem item,
        IReadOnlyList<StudyVocabItem> pool,
        bool deToVi,
        DeterministicRng rng)
    {
        var correct = deToVi
            ? item.MeaningVi.Trim()
            : (string.IsNullOrWhiteSpace(item.Article) ? item.Lemma : $"{item.Article} {item.Lemma}");

        var excluded = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { correct, item.Lemma, item.MeaningVi };
        foreach (var v in item.AcceptedVariants) excluded.Add(v.Trim());
        foreach (var s in item.Synonyms) excluded.Add(s.Trim());

        // Prefer same POS + same level distractors first; never allow synonyms/variants
        var distractors = pool
            .Where(other => !string.Equals(other.WordId, item.WordId, StringComparison.Ordinal))
            .OrderByDescending(other => string.Equals(other.Pos, item.Pos, StringComparison.OrdinalIgnoreCase))
            .ThenByDescending(other => string.Equals(other.Level, item.Level, StringComparison.OrdinalIgnoreCase))
            .ThenBy(other => other.WordId, StringComparer.Ordinal)
            .Select(other => deToVi
                ? other.MeaningVi.Trim()
                : (string.IsNullOrWhiteSpace(other.Article) ? other.Lemma : $"{other.Article} {other.Lemma}"))
            .Where(val => !string.IsNullOrWhiteSpace(val) && !excluded.Contains(val))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(3)
            .ToList();

        // Skip MCQ if insufficient valid distinct distractors (< 3)
        if (distractors.Count < 3) return null;

        var choices = ShuffleDeterministic([correct, .. distractors], rng);
        // Assert single-choice uniqueness
        if (choices.Count(c => string.Equals(c, correct, StringComparison.OrdinalIgnoreCase)) != 1) return null;

        return new GeneratedExercise
        {
            ExerciseId = $"ex-{(deToVi ? ExerciseMode.McqDeToVi : ExerciseMode.McqViToDe)}-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Meaning,
            Mode = deToVi ? ExerciseMode.McqDeToVi : ExerciseMode.McqViToDe,
            Prompt = deToVi
                ? (string.IsNullOrWhiteSpace(item.Article) ? item.Lemma : $"{item.Article} {item.Lemma}")
                : item.MeaningVi,
            SubPrompt = deToVi ? "Chọn nghĩa tiếng Việt đúng" : "Chọn từ tiếng Đức đúng",
            ExpectedAnswer = correct,
            AcceptedAnswers = [correct],
            Choices = choices,
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildArticle(StudyVocabItem item)
    {
        if (!string.Equals(item.Pos, "noun", StringComparison.OrdinalIgnoreCase)) return null;
        if (string.IsNullOrWhiteSpace(item.Article) || !Articles.Contains(item.Article, StringComparer.OrdinalIgnoreCase))
            return null;

        return new GeneratedExercise
        {
            ExerciseId = $"ex-Article-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Article,
            Mode = ExerciseMode.Article,
            Prompt = item.Lemma,
            SubPrompt = $"Chọn mạo từ đúng ({item.MeaningVi})",
            ExpectedAnswer = item.Article.ToLowerInvariant(),
            AcceptedAnswers = [item.Article.ToLowerInvariant()],
            Choices = [.. Articles],
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildPlural(StudyVocabItem item)
    {
        if (!string.Equals(item.Pos, "noun", StringComparison.OrdinalIgnoreCase)) return null;
        if (string.IsNullOrWhiteSpace(item.Plural)) return null;

        return new GeneratedExercise
        {
            ExerciseId = $"ex-Plural-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Plural,
            Mode = ExerciseMode.Plural,
            Prompt = string.IsNullOrWhiteSpace(item.Article) ? item.Lemma : $"{item.Article} {item.Lemma}",
            SubPrompt = $"Nhập dạng số nhiều (Plural) của danh từ ({item.MeaningVi})",
            ExpectedAnswer = item.Plural.Trim(),
            AcceptedAnswers = [item.Plural.Trim()],
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildConjugation(StudyVocabItem item, DeterministicRng rng)
    {
        if (!string.Equals(item.Pos, "verb", StringComparison.OrdinalIgnoreCase)) return null;
        if (item.ConjugationPraesens is null || item.ConjugationPraesens.Count == 0) return null;

        var keys = item.ConjugationPraesens.Keys.OrderBy(k => k, StringComparer.Ordinal).ToList();
        var pronoun = keys[rng.NextInt(keys.Count)];
        var expected = item.ConjugationPraesens[pronoun].Trim();
        if (string.IsNullOrWhiteSpace(expected)) return null;

        return new GeneratedExercise
        {
            ExerciseId = $"ex-Conjugation-{item.WordId}-{pronoun}",
            WordId = item.WordId,
            Skill = LearningSkill.Conjugation,
            Mode = ExerciseMode.ConjugationPraesens,
            Prompt = $"{pronoun} ___ ({item.Lemma})",
            SubPrompt = $"Chia động từ ở thì hiện tại Präsens ({item.MeaningVi})",
            ExpectedAnswer = expected,
            AcceptedAnswers = [expected, $"{pronoun} {expected}"],
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildAuxiliary(StudyVocabItem item)
    {
        if (!string.Equals(item.Pos, "verb", StringComparison.OrdinalIgnoreCase)) return null;
        if (string.IsNullOrWhiteSpace(item.Auxiliary) || !Auxiliaries.Contains(item.Auxiliary, StringComparer.OrdinalIgnoreCase))
            return null;

        return new GeneratedExercise
        {
            ExerciseId = $"ex-Auxiliary-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Conjugation,
            Mode = ExerciseMode.AuxiliaryHabenSein,
            Prompt = item.Lemma,
            SubPrompt = $"Động từ này chia Perfekt với trợ động từ nào? ({item.MeaningVi})",
            ExpectedAnswer = item.Auxiliary.ToLowerInvariant(),
            AcceptedAnswers = [item.Auxiliary.ToLowerInvariant()],
            Choices = [.. Auxiliaries],
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildPartizipII(StudyVocabItem item)
    {
        if (!string.Equals(item.Pos, "verb", StringComparison.OrdinalIgnoreCase)) return null;
        if (string.IsNullOrWhiteSpace(item.PartizipII)) return null;

        return new GeneratedExercise
        {
            ExerciseId = $"ex-PartizipII-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Conjugation,
            Mode = ExerciseMode.PartizipII,
            Prompt = item.Lemma,
            SubPrompt = $"Nhập dạng Partizip II ({item.MeaningVi})",
            ExpectedAnswer = item.PartizipII.Trim(),
            AcceptedAnswers = [item.PartizipII.Trim()],
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildCloze(StudyVocabItem item)
    {
        if (string.IsNullOrWhiteSpace(item.ExampleDe)) return null;
        var idx = item.ExampleDe.IndexOf(item.Lemma, StringComparison.OrdinalIgnoreCase);
        if (idx < 0) return null;

        var masked = item.ExampleDe.Remove(idx, item.Lemma.Length).Insert(idx, "____");
        return new GeneratedExercise
        {
            ExerciseId = $"ex-Cloze-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Sentence,
            Mode = ExerciseMode.Cloze,
            Prompt = masked,
            SubPrompt = item.ExampleVi ?? item.MeaningVi,
            ExpectedAnswer = item.Lemma,
            AcceptedAnswers = [item.Lemma],
            ContentVersion = item.ContentVersion
        };
    }

    private static GeneratedExercise? TryBuildSentence(StudyVocabItem item)
    {
        if (string.IsNullOrWhiteSpace(item.ExampleDe) || string.IsNullOrWhiteSpace(item.ExampleVi)) return null;
        return new GeneratedExercise
        {
            ExerciseId = $"ex-Sentence-{item.WordId}",
            WordId = item.WordId,
            Skill = LearningSkill.Sentence,
            Mode = ExerciseMode.Sentence,
            Prompt = item.ExampleVi,
            SubPrompt = $"Dùng từ \"{item.Lemma}\" để viết câu tiếng Đức",
            ExpectedAnswer = item.ExampleDe.Trim(),
            AcceptedAnswers = [item.ExampleDe.Trim()],
            ContentVersion = item.ContentVersion
        };
    }

    private static List<T> ShuffleDeterministic<T>(IReadOnlyList<T> items, DeterministicRng rng)
    {
        var copy = items.ToList();
        for (int i = copy.Count - 1; i > 0; i--)
        {
            int j = rng.NextInt(i + 1);
            (copy[i], copy[j]) = (copy[j], copy[i]);
        }
        return copy;
    }

    private sealed class DeterministicRng(int seed)
    {
        private uint _state = unchecked((uint)(seed == 0 ? 0x6D2B79F5 : seed));

        public uint NextUInt()
        {
            uint t = _state += 0x6D2B79F5;
            t = (t ^ (t >> 15)) * (t | 1u);
            t ^= t + (t ^ (t >> 7)) * (t | 61u);
            return t ^ (t >> 14);
        }

        public int NextInt(int maxExclusive) => maxExclusive <= 1 ? 0 : (int)(NextUInt() % (uint)maxExclusive);
    }
}
