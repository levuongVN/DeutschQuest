using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace DeutschQuest.Domain.Content;

public sealed record ContentValidationResult(bool IsValid, IReadOnlyList<string> Errors);

public static partial class ContentWorkflowService
{
    private static readonly HashSet<string> AllowedLevels = new(StringComparer.OrdinalIgnoreCase)
    {
        "A1", "A2", "B1", "B2"
    };

    private static readonly HashSet<string> DisallowedLicenses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Unknown", "Copyrighted", "Restricted", ""
    };

    [GeneratedRegex(@"<\s*(script|iframe|object|embed|svg|style)\b|on[a-z]+\s*=|javascript\s*:|vbscript\s*:|data\s*:\s*text/html", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex DangerousMarkupRegex();

    public static ContentValidationResult ValidateLesson(GrammarLessonRecord lesson)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(lesson.LessonId))
            errors.Add("Thiếu LessonId ổn định.");
        if (string.IsNullOrWhiteSpace(lesson.Title))
            errors.Add("Thiếu tiêu đề bài ngữ pháp.");
        if (!AllowedLevels.Contains(lesson.Level))
            errors.Add($"Trình độ không hợp lệ: '{lesson.Level}' (chỉ hỗ trợ A1, A2, B1, B2).");
        if (string.IsNullOrWhiteSpace(lesson.Formula))
            errors.Add("Thiếu công thức cốt lõi.");
        if (DisallowedLicenses.Contains(lesson.License?.Trim() ?? string.Empty))
            errors.Add("Thiếu thông tin giấy phép hợp lệ (ví dụ: Original-Personal hoặc CC-BY-SA-4.0).");

        if (ContainsDangerousMarkup(lesson.MarkdownBody) ||
            ContainsDangerousMarkup(lesson.SummaryVi) ||
            ContainsDangerousMarkup(lesson.Formula) ||
            ContainsDangerousMarkup(lesson.CommonMistakeVi))
        {
            errors.Add("Phát hiện mã HTML/script hoặc liên kết không an toàn (XSS) trong nội dung Markdown.");
        }

        var exIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var ex in lesson.Exercises)
        {
            if (string.IsNullOrWhiteSpace(ex.ExerciseId) || !exIds.Add(ex.ExerciseId))
                errors.Add($"Trùng hoặc thiếu ExerciseId '{ex.ExerciseId}'.");
            if (ex.Options.Count < 2)
                errors.Add($"Bài tập '{ex.ExerciseId}' cần tối thiểu 2 lựa chọn.");
            if (ex.CorrectIndex < 0 || ex.CorrectIndex >= ex.Options.Count)
                errors.Add($"Bài tập '{ex.ExerciseId}' có CorrectIndex ngoài phạm vi.");
            if (ContainsDangerousMarkup(ex.Prompt) || ContainsDangerousMarkup(ex.ExplanationVi))
                errors.Add($"Bài tập '{ex.ExerciseId}' chứa nội dung không an toàn.");
        }

        return new ContentValidationResult(errors.Count == 0, errors);
    }

    public static bool ContainsDangerousMarkup(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return false;
        return DangerousMarkupRegex().IsMatch(text);
    }

    /// <summary>
    /// Editing a Reviewed or Published lesson automatically creates a new Draft revision
    /// without mutating any previously published immutable snapshot.
    /// </summary>
    public static GrammarLessonRecord ApplyDraftEdit(
        GrammarLessonRecord existing,
        GrammarLessonRecord edited,
        DateTimeOffset nowUtc)
    {
        return edited with
        {
            LessonId = existing.LessonId,
            Status = ContentReviewStatus.Draft,
            Revision = existing.Revision + 1,
            PublishedVersion = existing.PublishedVersion,
            UpdatedAtUtc = nowUtc
        };
    }

    public static (GrammarLessonRecord Updated, GrammarPublishedSnapshot? Snapshot) TransitionStatus(
        GrammarLessonRecord current,
        ContentReviewStatus targetStatus,
        DateTimeOffset nowUtc)
    {
        var validation = ValidateLesson(current);
        if (targetStatus is ContentReviewStatus.Reviewed or ContentReviewStatus.Published && !validation.IsValid)
        {
            throw new InvalidOperationException($"Nội dung chưa hợp lệ: {string.Join("; ", validation.Errors)}");
        }

        return (current.Status, targetStatus) switch
        {
            (ContentReviewStatus.Draft, ContentReviewStatus.Reviewed) =>
                (current with { Status = ContentReviewStatus.Reviewed, UpdatedAtUtc = nowUtc }, null),

            (ContentReviewStatus.Reviewed, ContentReviewStatus.Published) => Publish(current, nowUtc),

            (ContentReviewStatus.Draft or ContentReviewStatus.Reviewed, ContentReviewStatus.Rejected) =>
                (current with { Status = ContentReviewStatus.Rejected, UpdatedAtUtc = nowUtc }, null),

            (ContentReviewStatus.Rejected, ContentReviewStatus.Draft) =>
                (current with { Status = ContentReviewStatus.Draft, Revision = current.Revision + 1, UpdatedAtUtc = nowUtc }, null),

            _ => throw new InvalidOperationException(
                $"Chuyển trạng thái không hợp lệ: {current.Status} -> {targetStatus}.")
        };
    }

    private static (GrammarLessonRecord Updated, GrammarPublishedSnapshot Snapshot) Publish(
        GrammarLessonRecord current,
        DateTimeOffset nowUtc)
    {
        var nextPublishedVersion = (current.PublishedVersion ?? 0) + 1;
        var published = current with
        {
            Status = ContentReviewStatus.Published,
            PublishedVersion = nextPublishedVersion,
            UpdatedAtUtc = nowUtc
        };

        var canonicalJson = JsonSerializer.Serialize(published);
        var hash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(canonicalJson)));
        var snapshot = new GrammarPublishedSnapshot(
            SnapshotKey: $"{published.LessonId}::v{nextPublishedVersion}",
            LessonId: published.LessonId,
            PublishedVersion: nextPublishedVersion,
            ContentHash: hash,
            Snapshot: published,
            PublishedAtUtc: nowUtc);

        return (published, snapshot);
    }

    /// <summary>
    /// Verified Klett Netzwerk neu Hybride Ausgabe allango catalog metadata (docs/CURRICULUM.md).
    /// Chapter titles are NEVER invented; generic labels are used until edition/book is verified by user.
    /// </summary>
    public static IReadOnlyList<CurriculumEditionInfo> GetOfficialCatalog() =>
    [
        new CurriculumEditionInfo(
            EditionId: "netzwerk-neu-hybride-allango",
            TextbookName: "Netzwerk neu",
            EditionLabel: "Hybride Ausgabe allango (Klett · ISBN xác minh danh mục)",
            MappingStatus: "unverified",
            Volumes:
            [
                new CurriculumVolumeInfo("a1-1", "A1", "Netzwerk neu A1.1", "978-3-12-607161-1", 6, "unverified", false),
                new CurriculumVolumeInfo("a1-2", "A1", "Netzwerk neu A1.2", "978-3-12-607169-7", 6, "unverified", false),
                new CurriculumVolumeInfo("a2-1", "A2", "Netzwerk neu A2.1", "978-3-12-607286-1", 6, "unverified", false),
                new CurriculumVolumeInfo("a2-2", "A2", "Netzwerk neu A2.2", "978-3-12-607287-8", 6, "unverified", false),
                new CurriculumVolumeInfo("b1-1", "B1", "Netzwerk neu B1.1", "978-3-12-607290-8", 6, "unverified", false),
                new CurriculumVolumeInfo("b1-2", "B1", "Netzwerk neu B1.2", "978-3-12-607291-5", 6, "unverified", false)
            ]),
        new CurriculumEditionInfo(
            EditionId: "deutschquest-b2-ausbildung-independent",
            TextbookName: "DeutschQuest B2 & Ausbildung",
            EditionLabel: "Lộ trình B2 độc lập (tự biên soạn, không phụ thuộc sách)",
            MappingStatus: "user-defined",
            Volumes:
            [
                new CurriculumVolumeInfo("b2-1", "B2", "B2.1 Độc lập · Đời sống & Công việc", null, 6, "user-defined", true),
                new CurriculumVolumeInfo("b2-2", "B2", "B2.2 Độc lập · Hồ sơ & Phỏng vấn Ausbildung", null, 6, "user-defined", true)
            ])
    ];
}
