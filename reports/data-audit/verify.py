"""Kiểm chứng tại máy (chạy từ root), chỉ đọc snapshot và hồ sơ Phase 0."""
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

audit = Path("reports/data-audit")
snapshot = json.loads((audit / "profile.json").read_text())
for name, item in snapshot["files"].items():
    raw = Path("data/raw") / name
    assert raw.stat().st_size == item["bytes"], name
    with raw.open("rb") as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1048576), b""):
            digest.update(block)
    assert digest.hexdigest() == item["sha256"], name

matrix = "14_REQUIREMENTS_TRACEABILITY.md"
def rows(path):
    return [line.split("|")[1:9] for line in path.read_text().splitlines()
            if re.match(r"^\| [A-Z]\d\d \|", line)]

expected = rows(Path("docs/prompt-kit") / matrix)
assert expected and rows(Path("docs/REQUIREMENTS_TRACEABILITY.md")) == expected
assert len({row[0] for row in expected}) == len(expected)

links = 0
for file in [Path("README.md"), *Path("docs").glob("*.md"), *audit.glob("*.md")]:
    for href in re.findall(r"\[[^\]]*\]\(([^)]+)\)", file.read_text()):
        url = urlsplit(href)
        if url.scheme or not url.path:
            continue
        assert (file.parent / unquote(url.path)).exists(), (file, href)
        links += 1
print(f"PASS: {len(snapshot['files'])} SHA-256; {len(expected)} requirement IDs; {links} local link targets")
