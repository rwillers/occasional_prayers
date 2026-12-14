import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_prayer_fields():
    for path in ROOT.glob("*/*.md"):
        header, _, body = path.read_text().partition("\n---\n")
        if "source_order:" not in header or path.stem == "index":
            continue
        # Strip valid names before looking for stray initials or broken blanks.
        text = body.replace("*N.*", "Name")
        assert not re.search(r"\b[MN]\.|\*N\*|(?:\\?_){2,}|——", text), path
        assert not re.search(r"Name\s+(?:Relieve|Remember|Lift|We)\b", text), path
        if path.parent.name == "acna2019":
            assert body.rstrip().endswith("**Amen.**"), path


def test_personal_and_divine_references():
    bishop = (ROOT / "parish-intercessory/1395.md").read_text()
    assert "defend *him*" in bishop
    assert "through him who is the good Shepherd" in bishop
    burial = (ROOT / "parish-sacraments/1028.md").read_text()
    assert burial.count("*brother*") == 2
    assert "*his* body" in burial and "of his grace" in burial
    sick = (ROOT / "tec1928/32.md").read_text()
    assert r"\[*N.*\]" in sick and "finally *he* may dwell" in sick
