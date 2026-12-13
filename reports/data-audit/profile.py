"""Audit Phase 0, chạy từ root. Chỉ đọc snapshot, xuất thống kê ra stdout."""
import bz2
import collections
import gzip
import hashlib
import json
import sqlite3
import struct
import unicodedata
import zipfile
from pathlib import Path

raw = Path("data/raw")
probes = "Schule Bank Schloss Maße Masse gegangen geholfen Bücher Kindern besser".split()
alpha_probe = "Hallo Name heißen kommen wohnen sprechen Deutsch lernen ich du".split()
result = {}
files = {}


def register(name, url):
    path = raw / name
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1048576), b""):
            digest.update(block)
    files[name] = dict(url=url, bytes=path.stat().st_size, sha256=digest.hexdigest())
    return path


def database(path):
    return sqlite3.connect(path.resolve().as_uri() + "?immutable=1&mode=ro", uri=True)


def profile_json(name, url):
    path = register(name, url)
    counts = collections.Counter()
    heads, lemma_heads, forms, languages = set(), set(), set(), collections.Counter()
    samples = collections.defaultdict(list)
    alpha = {head: 0 for head in alpha_probe}
    with (gzip.open if name.endswith(".gz") else open)(path, "rb") as stream:
        for line in stream:
            if name.endswith(".part") and not line.endswith(b"\n"):
                counts["partial_tail_excluded"] += 1
                break
            row = json.loads(line)
            counts["rows"] += 1
            languages[row.get("lang_code", "(absent)")] += 1
            if row.get("lang_code") != "de":
                continue
            counts["de_rows"] += 1
            head = unicodedata.normalize("NFC", row["word"])
            heads.add(head)
            senses = row.get("senses", [])
            if any(not s.get("form_of") and "form-of" not in s.get("tags", []) for s in senses):
                lemma_heads.add(head)
            if head in alpha:
                alpha[head] += sum(bool(s.get("glosses")) for s in senses)
            counts["senses"] += len(senses)
            counts["senses_with_gloss"] += sum(bool(s.get("glosses")) for s in senses)
            counts["rows_with_ipa"] += any(s.get("ipa") for s in row.get("sounds", []))
            counts["rows_with_examples"] += any(s.get("examples") for s in senses)
            row_forms = row.get("forms", [])
            counts["form_records"] += len(row_forms)
            forms.update(f["form"] for f in row_forms if f.get("form"))
            if head in probes:
                samples[head].append([row["pos"], len(senses), len(row_forms)])
    return dict(counts=counts, languages=languages, distinct_de_heads=len(heads),
                candidate_de_lemmas=len(lemma_heads), distinct_de_forms=len(forms), probes=samples, alpha_probe_glossed_senses=alpha)


for key, name, suffix in [
    ("S1", "en-de.jsonl.part", "dictionary/German/kaikki.org-dictionary-German.jsonl"),
    ("S2", "de.jsonl.part", "dewiktionary/raw-wiktextract-data.jsonl"),
    ("S3", "vi.jsonl.gz", "viwiktionary/raw-wiktextract-data.jsonl.gz")
]:
    result[key] = profile_json(name, "https://kaikki.org/" + suffix)

db = database(register("vn_de_dictionary.db", "https://github.com/tecxmate/vnme-data/releases/download/v1.0.0/vn_de_dictionary.db"))
result["S4"] = {
    "schema": dict(db.execute("select name,sql from sqlite_master where type='table'")),
    "words": db.execute("select count(*) from words").fetchone()[0],
    "source_meanings_heads": list(db.execute("""select s.name,count(*),count(distinct w.word)
        from meanings m join sources s on m.source_id=s.id join words w on w.id=m.word_id group by s.name""")),
    "integrity": db.execute("pragma integrity_check").fetchone()[0],
    "fk_errors": len(list(db.execute("pragma foreign_key_check"))),
    "missing_pos": db.execute("select count(*) from meanings where coalesce(trim(part_of_speech),'')=''").fetchone()[0],
    "missing_text": db.execute("select count(*) from meanings where trim(meaning_text)=''").fetchone()[0],
    "de_probes": {k: db.execute("""select count(*) from meanings m join words w on w.id=m.word_id
        join sources s on m.source_id=s.id where s.name='DucViet' and w.word=?""",(k,)).fetchone()[0] for k in probes}
}
de_words = {w for w, in db.execute("select w.word from words w join meanings m on m.word_id=w.id where m.source_id=1")}
with zipfile.ZipFile(register("DucViet.zip", "https://downloads.sourceforge.net/project/ovdp/Stardict/German/DucViet.zip")) as archive:
    idx = archive.read("DucViet/star_ducviet.idx")
    dict_size = archive.getinfo("DucViet/star_ducviet.dict").file_size
    pos = entries = 0
    names = set()
    while pos < len(idx):
        end = idx.index(b"\0", pos)
        names.add(idx[pos:end].decode("utf-8"))
        offset, size = struct.unpack_from(">II", idx, end + 1)
        assert offset + size <= dict_size
        pos = end + 9
        entries += 1
    result["S5"] = dict(entries=entries, distinct_heads=len(names), exact_heads_in_S4=len(names & de_words),
                        ifo=archive.read("DucViet/star_ducviet.ifo").decode(), crc_error=archive.testzip())
compressed_grund = register("grund.db.gz", "https://huggingface.co/datasets/cstr/grundwortschatz-voc-de/resolve/main/grundwortschatz-app.db.gz")
with gzip.open(compressed_grund, "rb") as compressed, (raw / "grund.db").open("rb") as expanded:
    while True:
        block = compressed.read(1048576)
        if block != expanded.read(1048576):
            raise ValueError("grund.db khác nội dung snapshot nén")
        if not block:
            break
grund = database(raw / "grund.db")
result["S6"] = dict(counts=list(grund.execute("select count(*),count(distinct nullif(lemma,'')),count(nullif(article,'')) from words"))[0],
                    columns=[x[1] for x in grund.execute("pragma table_info(words)")],
                    translation_languages=dict(grund.execute("select lang_code,count(*) from translations group by lang_code")))
base = "https://downloads.tatoeba.org/exports/per_language/"
link_name = "vie-deu_links.tsv.bz2"
with bz2.open(register(link_name, base + "vie/" + link_name), "rt") as stream:
    pairs = [tuple(line.strip().split("\t")) for line in stream]
found = []
sentence_counts = {}
for i, lang in enumerate(["vie", "deu"]):
    ids = {p[i] for p in pairs}
    owners = {}
    name = lang + "_sentences_detailed.tsv.bz2"
    with bz2.open(register(name, base + lang + "/" + name), "rt", encoding="utf-8") as stream:
        count = 0
        for line in stream:
            sid, code, sentence, owner, created, modified = line.rstrip("\n").split("\t")
            assert code == lang
            count += 1
            if sid in ids and sentence:
                owners[sid] = owner not in ("",r"\N")
        sentence_counts[lang] = count
    found.append(owners)
result["S7"] = dict(sentence_rows=sentence_counts, direct_links=len(pairs), unique_pairs=len(set(pairs)),
                    joined=sum(v in found[0] and d in found[1] for v,d in pairs),
                    both_named=sum(found[0].get(v,False) and found[1].get(d,False) for v,d in pairs))
print(json.dumps(dict(audit_date="2026-12-13",files=files,profiles=result), sort_keys=True,ensure_ascii=False,indent=2))
