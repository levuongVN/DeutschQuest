using System.Text.Json.Serialization;
using Microsoft.Data.Sqlite;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Adapters;

public sealed record SqliteS4AuditResult
{
    public required long TotalWords { get; init; }
    public required string IntegrityCheck { get; init; }
    public required int ForeignKeyErrors { get; init; }
    public required long MissingPosCount { get; init; }
    public required long MissingTextCount { get; init; }
    public required Dictionary<string, (long Meanings, long DistinctHeads)> BySource { get; init; }
    public required Dictionary<string, long> DeProbes { get; init; }
    [JsonIgnore]
    public HashSet<string> DucVietDeWords { get; init; } = [];
}

public sealed record SqliteS6AuditResult
{
    public required long TotalWordRows { get; init; }
    public required long DistinctNonEmptyLemmas { get; init; }
    public required long RowsWithArticle { get; init; }
    public required List<string> Columns { get; init; }
    public required Dictionary<string, long> TranslationLanguages { get; init; }
}

public sealed class SqliteAdapter
{
    static SqliteAdapter()
    {
        SQLitePCL.Batteries_V2.Init();
    }

    private static SqliteConnection OpenReadOnly(string filePath)
    {
        var csb = new SqliteConnectionStringBuilder
        {
            DataSource = Path.GetFullPath(filePath),
            Mode = SqliteOpenMode.ReadOnly,
            Pooling = false
        };
        var conn = new SqliteConnection(csb.ConnectionString);
        conn.Open();
        return conn;
    }

    public SqliteS4AuditResult AuditVnmeDatabase(string filePath, IEnumerable<string> probes)
    {
        using var conn = OpenReadOnly(filePath);

        var totalWords = ExecuteScalarLong(conn, "SELECT COUNT(*) FROM words");
        var integrity = ExecuteScalarString(conn, "PRAGMA integrity_check");

        var fkErrors = 0;
        using (var fkCmd = conn.CreateCommand())
        {
            fkCmd.CommandText = "PRAGMA foreign_key_check";
            using var reader = fkCmd.ExecuteReader();
            while (reader.Read()) fkErrors++;
        }

        var missingPos = ExecuteScalarLong(conn, "SELECT COUNT(*) FROM meanings WHERE COALESCE(TRIM(part_of_speech),'')=''");
        var missingText = ExecuteScalarLong(conn, "SELECT COUNT(*) FROM meanings WHERE TRIM(meaning_text)=''");

        var bySource = new Dictionary<string, (long, long)>(StringComparer.Ordinal);
        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = """
                SELECT s.name, COUNT(*), COUNT(DISTINCT w.word)
                FROM meanings m
                JOIN sources s ON m.source_id = s.id
                JOIN words w ON w.id = m.word_id
                GROUP BY s.name
                ORDER BY s.name
                """;
            using var reader = cmd.ExecuteReader();
            while (reader.Read())
            {
                bySource[reader.GetString(0)] = (reader.GetInt64(1), reader.GetInt64(2));
            }
        }

        var probeResults = new Dictionary<string, long>(StringComparer.Ordinal);
        using (var pCmd = conn.CreateCommand())
        {
            pCmd.CommandText = """
                SELECT COUNT(*)
                FROM meanings m
                JOIN words w ON w.id = m.word_id
                JOIN sources s ON s.id = m.source_id
                WHERE s.name = 'DucViet' AND w.word = $word
                """;
            var pWord = pCmd.Parameters.Add("$word", SqliteType.Text);
            foreach (var probe in probes)
            {
                pWord.Value = probe;
                probeResults[probe] = Convert.ToInt64(pCmd.ExecuteScalar());
            }
        }

        var deWords = new HashSet<string>(StringComparer.Ordinal);
        using (var dwCmd = conn.CreateCommand())
        {
            dwCmd.CommandText = "SELECT w.word FROM words w JOIN meanings m ON m.word_id = w.id WHERE m.source_id = 1";
            using var reader = dwCmd.ExecuteReader();
            while (reader.Read())
            {
                deWords.Add(reader.GetString(0));
            }
        }

        return new SqliteS4AuditResult
        {
            TotalWords = totalWords,
            IntegrityCheck = integrity,
            ForeignKeyErrors = fkErrors,
            MissingPosCount = missingPos,
            MissingTextCount = missingText,
            BySource = bySource,
            DeProbes = probeResults,
            DucVietDeWords = deWords
        };
    }

    public SqliteS6AuditResult AuditGrundwortschatzDatabase(string filePath)
    {
        using var conn = OpenReadOnly(filePath);

        long total = 0, distinctLemmas = 0, withArticle = 0;
        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "SELECT COUNT(*), COUNT(DISTINCT NULLIF(lemma,'')), COUNT(NULLIF(article,'')) FROM words";
            using var reader = cmd.ExecuteReader();
            if (reader.Read())
            {
                total = reader.GetInt64(0);
                distinctLemmas = reader.GetInt64(1);
                withArticle = reader.GetInt64(2);
            }
        }

        var columns = new List<string>();
        using (var colCmd = conn.CreateCommand())
        {
            colCmd.CommandText = "PRAGMA table_info(words)";
            using var reader = colCmd.ExecuteReader();
            while (reader.Read())
            {
                columns.Add(reader.GetString(1));
            }
        }

        var transLangs = new Dictionary<string, long>(StringComparer.Ordinal);
        using (var trCmd = conn.CreateCommand())
        {
            trCmd.CommandText = "SELECT lang_code, COUNT(*) FROM translations GROUP BY lang_code ORDER BY lang_code";
            using var reader = trCmd.ExecuteReader();
            while (reader.Read())
            {
                transLangs[reader.GetString(0)] = reader.GetInt64(1);
            }
        }

        return new SqliteS6AuditResult
        {
            TotalWordRows = total,
            DistinctNonEmptyLemmas = distinctLemmas,
            RowsWithArticle = withArticle,
            Columns = columns,
            TranslationLanguages = transLangs
        };
    }

    private static long ExecuteScalarLong(SqliteConnection conn, string sql)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        return Convert.ToInt64(cmd.ExecuteScalar());
    }

    private static string ExecuteScalarString(SqliteConnection conn, string sql)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        return Convert.ToString(cmd.ExecuteScalar()) ?? "";
    }
}
