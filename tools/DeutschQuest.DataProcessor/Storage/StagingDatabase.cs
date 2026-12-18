using System.Text.Json;
using Microsoft.Data.Sqlite;
using DeutschQuest.DataProcessor.Domain;

namespace DeutschQuest.DataProcessor.Storage;

/// <summary>
/// Offline-only SQLite staging database for idempotent import, normalization, provenance, conflicts & rejects.
/// All queries use parameterized SQL; reruns with identical (source_id, snapshot_sha256) never duplicate rows.
/// </summary>
public sealed class StagingDatabase : IDisposable
{
    private readonly SqliteConnection _conn;

    static StagingDatabase()
    {
        SQLitePCL.Batteries_V2.Init();
    }

    public StagingDatabase(string dbPath)
    {
        var dir = Path.GetDirectoryName(Path.GetFullPath(dbPath));
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }

        var csb = new SqliteConnectionStringBuilder
        {
            DataSource = Path.GetFullPath(dbPath),
            Mode = SqliteOpenMode.ReadWriteCreate,
            Pooling = false
        };
        _conn = new SqliteConnection(csb.ConnectionString);
        _conn.Open();
        InitializeSchema();
    }

    private void InitializeSchema()
    {
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS runs (
                run_key TEXT PRIMARY KEY,
                source_id TEXT NOT NULL,
                snapshot_sha256 TEXT NOT NULL,
                file_bytes INTEGER NOT NULL,
                license_group TEXT NOT NULL,
                public_export_allowed INTEGER NOT NULL,
                raw_rows INTEGER NOT NULL,
                de_rows INTEGER NOT NULL,
                reject_count INTEGER NOT NULL,
                status TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lexemes (
                lexeme_id TEXT PRIMARY KEY,
                source_id TEXT NOT NULL,
                lemma_display TEXT NOT NULL,
                lemma_nfc TEXT NOT NULL,
                language TEXT NOT NULL,
                pos TEXT NOT NULL,
                homograph_index INTEGER NOT NULL,
                search_casefold TEXT NOT NULL,
                search_umlaut_fold TEXT NOT NULL,
                license_group TEXT NOT NULL,
                layer TEXT NOT NULL,
                ipa_json TEXT NOT NULL,
                morphology_json TEXT,
                review_status TEXT NOT NULL,
                review_provenance_json TEXT
            );

            CREATE TABLE IF NOT EXISTS senses (
                sense_id TEXT PRIMARY KEY,
                lexeme_id TEXT NOT NULL,
                sense_index INTEGER NOT NULL,
                glosses_json TEXT NOT NULL,
                gloss_status TEXT NOT NULL,
                examples_json TEXT NOT NULL,
                source_refs_json TEXT NOT NULL,
                review_status TEXT NOT NULL,
                review_provenance_json TEXT,
                FOREIGN KEY (lexeme_id) REFERENCES lexemes(lexeme_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS forms (
                form_id TEXT PRIMARY KEY,
                lexeme_id TEXT NOT NULL,
                form_nfc TEXT NOT NULL,
                search_casefold TEXT NOT NULL,
                search_umlaut_fold TEXT NOT NULL,
                features_json TEXT NOT NULL,
                rank INTEGER NOT NULL,
                source_id TEXT NOT NULL,
                FOREIGN KEY (lexeme_id) REFERENCES lexemes(lexeme_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS source_refs (
                ref_key TEXT PRIMARY KEY,
                lexeme_id TEXT NOT NULL,
                source_id TEXT NOT NULL,
                snapshot_sha256 TEXT NOT NULL,
                record_locator TEXT NOT NULL,
                attribution TEXT NOT NULL,
                license TEXT NOT NULL,
                license_group TEXT NOT NULL,
                FOREIGN KEY (lexeme_id) REFERENCES lexemes(lexeme_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS sentence_pairs (
                pair_id TEXT PRIMARY KEY,
                de_sentence_id TEXT NOT NULL,
                de_text TEXT NOT NULL,
                de_owner TEXT NOT NULL,
                vi_sentence_id TEXT NOT NULL,
                vi_text TEXT NOT NULL,
                vi_owner TEXT NOT NULL,
                license TEXT NOT NULL,
                license_group TEXT NOT NULL,
                attribution TEXT NOT NULL,
                review_status TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS conflicts (
                conflict_id TEXT PRIMARY KEY,
                lemma_nfc TEXT NOT NULL,
                pos TEXT NOT NULL,
                field TEXT NOT NULL,
                source_a TEXT NOT NULL,
                value_a TEXT NOT NULL,
                source_b TEXT NOT NULL,
                value_b TEXT NOT NULL,
                resolution TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rejects (
                reject_key TEXT PRIMARY KEY,
                source_id TEXT NOT NULL,
                record_locator TEXT NOT NULL,
                reason_code TEXT NOT NULL,
                message TEXT NOT NULL,
                sample_excerpt TEXT
            );

            CREATE TABLE IF NOT EXISTS id_migrations (
                old_id TEXT PRIMARY KEY,
                new_id TEXT NOT NULL,
                from_version TEXT NOT NULL,
                to_version TEXT NOT NULL,
                reason TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_lexemes_lemma ON lexemes(lemma_nfc);
            CREATE INDEX IF NOT EXISTS idx_lexemes_casefold ON lexemes(search_casefold);
            CREATE INDEX IF NOT EXISTS idx_lexemes_license ON lexemes(license_group);
            CREATE INDEX IF NOT EXISTS idx_forms_form ON forms(form_nfc);
            CREATE INDEX IF NOT EXISTS idx_forms_casefold ON forms(search_casefold);
            CREATE INDEX IF NOT EXISTS idx_senses_lexeme ON senses(lexeme_id);
            """;
        cmd.ExecuteNonQuery();
    }

    public SqliteTransaction BeginTransaction() => _conn.BeginTransaction();

    public void UpsertRun(
        SqliteTransaction tx,
        string sourceId,
        string snapshotSha256,
        long fileBytes,
        string licenseGroup,
        bool publicExportAllowed,
        long rawRows,
        long deRows,
        long rejectCount,
        string status)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO runs (run_key, source_id, snapshot_sha256, file_bytes, license_group, public_export_allowed, raw_rows, de_rows, reject_count, status)
            VALUES ($runKey, $sourceId, $sha, $bytes, $licGroup, $pub, $raw, $de, $rej, $status)
            ON CONFLICT(run_key) DO UPDATE SET
                raw_rows = excluded.raw_rows,
                de_rows = excluded.de_rows,
                reject_count = excluded.reject_count,
                status = excluded.status;
            """;
        cmd.Parameters.AddWithValue("$runKey", $"{sourceId}:{snapshotSha256}");
        cmd.Parameters.AddWithValue("$sourceId", sourceId);
        cmd.Parameters.AddWithValue("$sha", snapshotSha256);
        cmd.Parameters.AddWithValue("$bytes", fileBytes);
        cmd.Parameters.AddWithValue("$licGroup", licenseGroup);
        cmd.Parameters.AddWithValue("$pub", publicExportAllowed ? 1 : 0);
        cmd.Parameters.AddWithValue("$raw", rawRows);
        cmd.Parameters.AddWithValue("$de", deRows);
        cmd.Parameters.AddWithValue("$rej", rejectCount);
        cmd.Parameters.AddWithValue("$status", status);
        cmd.ExecuteNonQuery();
    }

    public void UpsertLexeme(SqliteTransaction tx, LexemeRecord lexeme)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO lexemes (
                lexeme_id, source_id, lemma_display, lemma_nfc, language, pos, homograph_index,
                search_casefold, search_umlaut_fold, license_group, layer,
                ipa_json, morphology_json, review_status, review_provenance_json
            ) VALUES (
                $id, $src, $disp, $nfc, $lang, $pos, $hom,
                $cf, $uf, $lic, $layer,
                $ipa, $morph, $rev, $prov
            )
            ON CONFLICT(lexeme_id) DO NOTHING;
            """;
        cmd.Parameters.AddWithValue("$id", lexeme.LexemeId);
        cmd.Parameters.AddWithValue("$src", lexeme.SourceId);
        cmd.Parameters.AddWithValue("$disp", lexeme.LemmaDisplay);
        cmd.Parameters.AddWithValue("$nfc", lexeme.LemmaNfc);
        cmd.Parameters.AddWithValue("$lang", lexeme.Language);
        cmd.Parameters.AddWithValue("$pos", lexeme.Pos);
        cmd.Parameters.AddWithValue("$hom", lexeme.HomographIndex);
        cmd.Parameters.AddWithValue("$cf", lexeme.SearchCasefold);
        cmd.Parameters.AddWithValue("$uf", lexeme.SearchUmlautFold);
        cmd.Parameters.AddWithValue("$lic", lexeme.LicenseGroup);
        cmd.Parameters.AddWithValue("$layer", lexeme.Layer);
        cmd.Parameters.AddWithValue("$ipa", JsonSerializer.Serialize(lexeme.Ipa, CanonicalJson.CompactOptions));
        cmd.Parameters.AddWithValue("$morph", lexeme.Morphology is null
            ? DBNull.Value
            : JsonSerializer.Serialize(lexeme.Morphology, CanonicalJson.CompactOptions));
        cmd.Parameters.AddWithValue("$rev", lexeme.ReviewStatus.ToString());
        cmd.Parameters.AddWithValue("$prov", lexeme.ReviewProvenance is null
            ? DBNull.Value
            : JsonSerializer.Serialize(lexeme.ReviewProvenance, CanonicalJson.CompactOptions));
        cmd.ExecuteNonQuery();

        foreach (var sr in lexeme.SourceRefs)
        {
            UpsertSourceRef(tx, lexeme.LexemeId, sr);
        }

        foreach (var sense in lexeme.Senses)
        {
            UpsertSense(tx, sense);
        }
    }

    public void UpsertSense(SqliteTransaction tx, SenseRecord sense)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO senses (
                sense_id, lexeme_id, sense_index, glosses_json, gloss_status,
                examples_json, source_refs_json, review_status, review_provenance_json
            ) VALUES (
                $id, $lexId, $idx, $glosses, $status,
                $examples, $refs, $rev, $prov
            )
            ON CONFLICT(sense_id) DO NOTHING;
            """;
        cmd.Parameters.AddWithValue("$id", sense.SenseId);
        cmd.Parameters.AddWithValue("$lexId", sense.LexemeId);
        cmd.Parameters.AddWithValue("$idx", sense.SenseIndex);
        cmd.Parameters.AddWithValue("$glosses", JsonSerializer.Serialize(sense.Glosses, CanonicalJson.CompactOptions));
        cmd.Parameters.AddWithValue("$status", sense.GlossStatus.ToString());
        cmd.Parameters.AddWithValue("$examples", JsonSerializer.Serialize(sense.Examples, CanonicalJson.CompactOptions));
        cmd.Parameters.AddWithValue("$refs", JsonSerializer.Serialize(sense.SourceRefs, CanonicalJson.CompactOptions));
        cmd.Parameters.AddWithValue("$rev", sense.ReviewStatus.ToString());
        cmd.Parameters.AddWithValue("$prov", sense.ReviewProvenance is null
            ? DBNull.Value
            : JsonSerializer.Serialize(sense.ReviewProvenance, CanonicalJson.CompactOptions));
        cmd.ExecuteNonQuery();
    }

    public void UpsertForm(SqliteTransaction tx, FormRecord form)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO forms (
                form_id, lexeme_id, form_nfc, search_casefold, search_umlaut_fold,
                features_json, rank, source_id
            ) VALUES (
                $id, $lexId, $nfc, $cf, $uf, $feat, $rank, $src
            )
            ON CONFLICT(form_id) DO NOTHING;
            """;
        cmd.Parameters.AddWithValue("$id", form.FormId);
        cmd.Parameters.AddWithValue("$lexId", form.LexemeId);
        cmd.Parameters.AddWithValue("$nfc", form.FormNfc);
        cmd.Parameters.AddWithValue("$cf", form.SearchCasefold);
        cmd.Parameters.AddWithValue("$uf", form.SearchUmlautFold);
        cmd.Parameters.AddWithValue("$feat", JsonSerializer.Serialize(form.Features, CanonicalJson.CompactOptions));
        cmd.Parameters.AddWithValue("$rank", form.Rank);
        cmd.Parameters.AddWithValue("$src", form.SourceId);
        cmd.ExecuteNonQuery();
    }

    public void UpsertSourceRef(SqliteTransaction tx, string lexemeId, SourceRef sr)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO source_refs (ref_key, lexeme_id, source_id, snapshot_sha256, record_locator, attribution, license, license_group)
            VALUES ($key, $lexId, $src, $sha, $loc, $attr, $lic, $grp)
            ON CONFLICT(ref_key) DO NOTHING;
            """;
        var key = $"{lexemeId}|{sr.SourceId}|{sr.SnapshotSha256}|{sr.RecordLocator}";
        cmd.Parameters.AddWithValue("$key", key);
        cmd.Parameters.AddWithValue("$lexId", lexemeId);
        cmd.Parameters.AddWithValue("$src", sr.SourceId);
        cmd.Parameters.AddWithValue("$sha", sr.SnapshotSha256);
        cmd.Parameters.AddWithValue("$loc", sr.RecordLocator);
        cmd.Parameters.AddWithValue("$attr", sr.Attribution);
        cmd.Parameters.AddWithValue("$lic", sr.License);
        cmd.Parameters.AddWithValue("$grp", sr.LicenseGroup);
        cmd.ExecuteNonQuery();
    }

    public void UpsertSentencePair(SqliteTransaction tx, SentencePairRecord pair)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO sentence_pairs (
                pair_id, de_sentence_id, de_text, de_owner, vi_sentence_id, vi_text, vi_owner,
                license, license_group, attribution, review_status
            ) VALUES (
                $id, $deId, $deText, $deOwner, $viId, $viText, $viOwner,
                $lic, $grp, $attr, $rev
            )
            ON CONFLICT(pair_id) DO NOTHING;
            """;
        cmd.Parameters.AddWithValue("$id", pair.PairId);
        cmd.Parameters.AddWithValue("$deId", pair.DeSentenceId);
        cmd.Parameters.AddWithValue("$deText", pair.DeText);
        cmd.Parameters.AddWithValue("$deOwner", pair.DeOwner);
        cmd.Parameters.AddWithValue("$viId", pair.ViSentenceId);
        cmd.Parameters.AddWithValue("$viText", pair.ViText);
        cmd.Parameters.AddWithValue("$viOwner", pair.ViOwner);
        cmd.Parameters.AddWithValue("$lic", pair.License);
        cmd.Parameters.AddWithValue("$grp", pair.LicenseGroup);
        cmd.Parameters.AddWithValue("$attr", pair.Attribution);
        cmd.Parameters.AddWithValue("$rev", pair.ReviewStatus.ToString());
        cmd.ExecuteNonQuery();
    }

    public void UpsertConflict(SqliteTransaction tx, ConflictRecord conflict)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO conflicts (conflict_id, lemma_nfc, pos, field, source_a, value_a, source_b, value_b, resolution)
            VALUES ($id, $lemma, $pos, $field, $sa, $va, $sb, $vb, $res)
            ON CONFLICT(conflict_id) DO NOTHING;
            """;
        cmd.Parameters.AddWithValue("$id", conflict.ConflictId);
        cmd.Parameters.AddWithValue("$lemma", conflict.LemmaNfc);
        cmd.Parameters.AddWithValue("$pos", conflict.Pos);
        cmd.Parameters.AddWithValue("$field", conflict.Field);
        cmd.Parameters.AddWithValue("$sa", conflict.SourceA);
        cmd.Parameters.AddWithValue("$va", conflict.ValueA);
        cmd.Parameters.AddWithValue("$sb", conflict.SourceB);
        cmd.Parameters.AddWithValue("$vb", conflict.ValueB);
        cmd.Parameters.AddWithValue("$res", conflict.Resolution);
        cmd.ExecuteNonQuery();
    }

    public void UpsertReject(SqliteTransaction tx, RejectRecord reject)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO rejects (reject_key, source_id, record_locator, reason_code, message, sample_excerpt)
            VALUES ($key, $src, $loc, $code, $msg, $ex)
            ON CONFLICT(reject_key) DO NOTHING;
            """;
        cmd.Parameters.AddWithValue("$key", $"{reject.SourceId}|{reject.RecordLocator}|{reject.ReasonCode}");
        cmd.Parameters.AddWithValue("$src", reject.SourceId);
        cmd.Parameters.AddWithValue("$loc", reject.RecordLocator);
        cmd.Parameters.AddWithValue("$code", reject.ReasonCode);
        cmd.Parameters.AddWithValue("$msg", reject.Message);
        cmd.Parameters.AddWithValue("$ex", (object?)reject.SampleExcerpt ?? DBNull.Value);
        cmd.ExecuteNonQuery();
    }

    public List<LexemeRecord> LoadLexemesByLicenseGroup(string licenseGroup)
    {
        var lexemes = new List<LexemeRecord>();
        var sensesByLexeme = LoadAllSensesGrouped();
        var refsByLexeme = LoadAllSourceRefsGrouped();

        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            SELECT lexeme_id, source_id, lemma_display, lemma_nfc, language, pos, homograph_index,
                   search_casefold, search_umlaut_fold, license_group, layer,
                   ipa_json, morphology_json, review_status, review_provenance_json
            FROM lexemes
            WHERE license_group = $grp
            ORDER BY lexeme_id ASC
            """;
        cmd.Parameters.AddWithValue("$grp", licenseGroup);

        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var id = reader.GetString(0);
            var ipas = JsonSerializer.Deserialize<List<string>>(reader.GetString(11), CanonicalJson.ReadOptions) ?? [];
            var morph = reader.IsDBNull(12)
                ? null
                : JsonSerializer.Deserialize<MorphologyInfo>(reader.GetString(12), CanonicalJson.ReadOptions);
            var revStatus = Enum.Parse<ReviewStatus>(reader.GetString(13));
            var prov = reader.IsDBNull(14)
                ? null
                : JsonSerializer.Deserialize<ReviewProvenance>(reader.GetString(14), CanonicalJson.ReadOptions);

            lexemes.Add(new LexemeRecord
            {
                LexemeId = id,
                SourceId = reader.GetString(1),
                LemmaDisplay = reader.GetString(2),
                LemmaNfc = reader.GetString(3),
                Language = reader.GetString(4),
                Pos = reader.GetString(5),
                HomographIndex = reader.GetInt32(6),
                SearchCasefold = reader.GetString(7),
                SearchUmlautFold = reader.GetString(8),
                LicenseGroup = reader.GetString(9),
                Layer = reader.GetString(10),
                Ipa = ipas,
                Morphology = morph,
                Senses = sensesByLexeme.TryGetValue(id, out var sList) ? sList : [],
                SourceRefs = refsByLexeme.TryGetValue(id, out var rList) ? rList : [],
                ReviewStatus = revStatus,
                ReviewProvenance = prov
            });
        }

        return lexemes;
    }

    public List<LexemeRecord> LoadAllLexemes()
    {
        var all = new List<LexemeRecord>();
        foreach (var grp in GetDistinctLicenseGroups())
        {
            all.AddRange(LoadLexemesByLicenseGroup(grp));
        }
        return all.OrderBy(l => l.LexemeId, StringComparer.Ordinal).ToList();
    }

    public void ClearConflicts(SqliteTransaction tx)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = "DELETE FROM conflicts";
        cmd.ExecuteNonQuery();
    }

    public void UpsertIdMigration(SqliteTransaction tx, string oldId, string newId, string fromVersion, string toVersion, string reason)
    {
        using var cmd = _conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO id_migrations (old_id, new_id, from_version, to_version, reason)
            VALUES ($old, $new, $from, $to, $reason)
            ON CONFLICT(old_id) DO UPDATE SET new_id = excluded.new_id, to_version = excluded.to_version, reason = excluded.reason;
            """;
        cmd.Parameters.AddWithValue("$old", oldId);
        cmd.Parameters.AddWithValue("$new", newId);
        cmd.Parameters.AddWithValue("$from", fromVersion);
        cmd.Parameters.AddWithValue("$to", toVersion);
        cmd.Parameters.AddWithValue("$reason", reason);
        cmd.ExecuteNonQuery();
    }

    public Dictionary<string, string> LoadIdMigrations()
    {
        var map = new Dictionary<string, string>(StringComparer.Ordinal);
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = "SELECT old_id, new_id FROM id_migrations ORDER BY old_id ASC";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            map[reader.GetString(0)] = reader.GetString(1);
        }
        return map;
    }

    public List<FormRecord> LoadFormsForLicenseGroup(string licenseGroup)
    {
        var forms = new List<FormRecord>();
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            SELECT f.form_id, f.lexeme_id, f.form_nfc, f.search_casefold, f.search_umlaut_fold,
                   f.features_json, f.rank, f.source_id
            FROM forms f
            JOIN lexemes l ON f.lexeme_id = l.lexeme_id
            WHERE l.license_group = $grp
            ORDER BY f.form_id ASC
            """;
        cmd.Parameters.AddWithValue("$grp", licenseGroup);

        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            forms.Add(new FormRecord
            {
                FormId = reader.GetString(0),
                LexemeId = reader.GetString(1),
                FormNfc = reader.GetString(2),
                SearchCasefold = reader.GetString(3),
                SearchUmlautFold = reader.GetString(4),
                Features = JsonSerializer.Deserialize<List<string>>(reader.GetString(5), CanonicalJson.ReadOptions) ?? [],
                Rank = reader.GetInt32(6),
                SourceId = reader.GetString(7)
            });
        }
        return forms;
    }

    public List<SentencePairRecord> LoadSentencePairsByLicenseGroup(string licenseGroup)
    {
        var pairs = new List<SentencePairRecord>();
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            SELECT pair_id, de_sentence_id, de_text, de_owner, vi_sentence_id, vi_text, vi_owner,
                   license, license_group, attribution, review_status
            FROM sentence_pairs
            WHERE license_group = $grp
            ORDER BY pair_id ASC
            """;
        cmd.Parameters.AddWithValue("$grp", licenseGroup);

        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            pairs.Add(new SentencePairRecord
            {
                PairId = reader.GetString(0),
                DeSentenceId = reader.GetString(1),
                DeText = reader.GetString(2),
                DeOwner = reader.GetString(3),
                ViSentenceId = reader.GetString(4),
                ViText = reader.GetString(5),
                ViOwner = reader.GetString(6),
                License = reader.GetString(7),
                LicenseGroup = reader.GetString(8),
                Attribution = reader.GetString(9),
                ReviewStatus = Enum.Parse<ReviewStatus>(reader.GetString(10))
            });
        }
        return pairs;
    }

    public List<RejectRecord> LoadRejects()
    {
        var list = new List<RejectRecord>();
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = "SELECT source_id, record_locator, reason_code, message, sample_excerpt FROM rejects ORDER BY reject_key ASC";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            list.Add(new RejectRecord
            {
                SourceId = reader.GetString(0),
                RecordLocator = reader.GetString(1),
                ReasonCode = reader.GetString(2),
                Message = reader.GetString(3),
                SampleExcerpt = reader.IsDBNull(4) ? null : reader.GetString(4)
            });
        }
        return list;
    }

    public List<ConflictRecord> LoadConflicts()
    {
        var list = new List<ConflictRecord>();
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = "SELECT conflict_id, lemma_nfc, pos, field, source_a, value_a, source_b, value_b, resolution FROM conflicts ORDER BY conflict_id ASC";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            list.Add(new ConflictRecord
            {
                ConflictId = reader.GetString(0),
                LemmaNfc = reader.GetString(1),
                Pos = reader.GetString(2),
                Field = reader.GetString(3),
                SourceA = reader.GetString(4),
                ValueA = reader.GetString(5),
                SourceB = reader.GetString(6),
                ValueB = reader.GetString(7),
                Resolution = reader.GetString(8)
            });
        }
        return list;
    }

    public List<string> GetDistinctLicenseGroups()
    {
        var groups = new SortedSet<string>(StringComparer.Ordinal);
        using (var cmd = _conn.CreateCommand())
        {
            cmd.CommandText = "SELECT DISTINCT license_group FROM lexemes";
            using var reader = cmd.ExecuteReader();
            while (reader.Read()) groups.Add(reader.GetString(0));
        }
        using (var cmd = _conn.CreateCommand())
        {
            cmd.CommandText = "SELECT DISTINCT license_group FROM sentence_pairs";
            using var reader = cmd.ExecuteReader();
            while (reader.Read()) groups.Add(reader.GetString(0));
        }
        return groups.ToList();
    }

    public (long Lexemes, long Senses, long Forms, long SentencePairs, long Rejects, long Conflicts, string Integrity, int FkErrors) GetStats()
    {
        var fkErrors = 0;
        using (var fk = _conn.CreateCommand())
        {
            fk.CommandText = "PRAGMA foreign_key_check";
            using var r = fk.ExecuteReader();
            while (r.Read()) fkErrors++;
        }
        return (
            CountTable("lexemes"),
            CountTable("senses"),
            CountTable("forms"),
            CountTable("sentence_pairs"),
            CountTable("rejects"),
            CountTable("conflicts"),
            ScalarString("PRAGMA integrity_check"),
            fkErrors
        );
    }

    private long CountTable(string table)
    {
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = $"SELECT COUNT(*) FROM {table}";
        return Convert.ToInt64(cmd.ExecuteScalar());
    }

    private string ScalarString(string sql)
    {
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = sql;
        return Convert.ToString(cmd.ExecuteScalar()) ?? "";
    }

    private Dictionary<string, List<SenseRecord>> LoadAllSensesGrouped()
    {
        var map = new Dictionary<string, List<SenseRecord>>(StringComparer.Ordinal);
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            SELECT sense_id, lexeme_id, sense_index, glosses_json, gloss_status,
                   examples_json, source_refs_json, review_status, review_provenance_json
            FROM senses
            ORDER BY lexeme_id ASC, sense_index ASC, sense_id ASC
            """;
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var lexId = reader.GetString(1);
            var sense = new SenseRecord
            {
                SenseId = reader.GetString(0),
                LexemeId = lexId,
                SenseIndex = reader.GetInt32(2),
                Glosses = JsonSerializer.Deserialize<List<GlossEntry>>(reader.GetString(3), CanonicalJson.ReadOptions) ?? [],
                GlossStatus = Enum.Parse<GlossCoverageStatus>(reader.GetString(4)),
                Examples = JsonSerializer.Deserialize<List<ExampleEntry>>(reader.GetString(5), CanonicalJson.ReadOptions) ?? [],
                SourceRefs = JsonSerializer.Deserialize<List<SourceRef>>(reader.GetString(6), CanonicalJson.ReadOptions) ?? [],
                ReviewStatus = Enum.Parse<ReviewStatus>(reader.GetString(7)),
                ReviewProvenance = reader.IsDBNull(8)
                    ? null
                    : JsonSerializer.Deserialize<ReviewProvenance>(reader.GetString(8), CanonicalJson.ReadOptions)
            };
            if (!map.TryGetValue(lexId, out var list))
            {
                list = [];
                map[lexId] = list;
            }
            list.Add(sense);
        }
        return map;
    }

    private Dictionary<string, List<SourceRef>> LoadAllSourceRefsGrouped()
    {
        var map = new Dictionary<string, List<SourceRef>>(StringComparer.Ordinal);
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            SELECT lexeme_id, source_id, snapshot_sha256, record_locator, attribution, license, license_group
            FROM source_refs
            ORDER BY ref_key ASC
            """;
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var lexId = reader.GetString(0);
            var sr = new SourceRef
            {
                SourceId = reader.GetString(1),
                SnapshotSha256 = reader.GetString(2),
                RecordLocator = reader.GetString(3),
                Attribution = reader.GetString(4),
                License = reader.GetString(5),
                LicenseGroup = reader.GetString(6)
            };
            if (!map.TryGetValue(lexId, out var list))
            {
                list = [];
                map[lexId] = list;
            }
            list.Add(sr);
        }
        return map;
    }

    public void Dispose() => _conn.Dispose();
}
