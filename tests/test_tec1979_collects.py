import re
from pathlib import Path

import pytest
import yaml

from tests.module_loader import load_script_module

importer = load_script_module("import_tec1979_collects")
ROOT = Path(__file__).resolve().parents[1]


def test_paginated_collect_and_fields():
    source = """
    <p><strong>Of a Martyr</strong></p>
    <p>Thy servant <em>Name</em> confessed thy Name before</p>
    <p class="leftfoot">246 Collects</p>
    <p>the rulers. We remember him in [prayer]. <em>Amen.</em></p>
    <p class="rubric">or this</p>
    <p>Give <em>him</em> peace through thy only-<br/>begotten Son. Amen.</p>
    <p><em>Preface of a Saint</em></p>
    """
    first, second = importer.parse(source, "common")
    assert first == (
        "Of a Martyr",
        "Commons of Commemoration",
        r"Thy servant *N.* confessed thy Name before the rulers. We remember *him* in \[prayer\]. **Amen.**",
    )
    assert second[2] == "Give *him* peace through thy only-begotten Son. **Amen.**"


def test_template_exceptions():
    assert (
        importer.normalize("those (or <em>N.</em>, or <em>NN.</em>) here. Amen.")
        == "those (or *N.*, or *N.* and *N.*) here. **Amen.**"
    )
    assert (
        importer.normalize("the _____ people. Amen.", common=True)
        == "the … people. **Amen.**"
    )
    with pytest.raises(ValueError, match="Unresolved"):
        importer.normalize("thy servant Name. Amen.")
    with pytest.raises(ValueError, match="Unfinished"):
        list(importer.parse("<p><b>Of a Saint</b></p><p>Grant us</p>", "common"))


def test_paired_pages_and_existing_topics():
    topics = set()
    for path in ROOT.glob("*/[0-9]*.md"):
        if not path.parent.name.startswith("tec1979collects-"):
            for line in path.read_text().splitlines():
                if line.startswith("tags: ["):
                    topics.update(yaml.safe_load(line)["tags"])
    expected = set(range(1, 159))
    editions = []
    for rite in ("traditional", "contemporary"):
        directory = ROOT / f"tec1979collects-{rite}"
        assert {int(p.stem) for p in directory.glob("[0-9]*.md")} == expected
        pages = {}
        for n in expected:
            _, metadata, body = (directory / f"{n}.md").read_text().split("---", 2)
            page = yaml.safe_load(metadata)
            assert page["source_order"] == n
            assert page["tags"] and set(page["tags"]) <= topics
            assert body.rstrip().endswith("**Amen.**")
            assert body.count("Amen.") == 1
            assert not re.search(r"__|<|Preface|(?<!\*)\bN\.|\bNN\.", body)
            pages[n] = page, re.findall(r"\*\w+\.?\*", body)
        assert len({page["title"] for page, fields in pages.values()}) == 158
        assert pages[116][1][:3] == ["*N.*", "*his*", "*his*"]
        assert pages[151][0]["tags"] == ["Various Occasions", "Social Order"]
        assert pages[152][0]["tags"] == ["Various Occasions", "Creation"]
        editions.append(pages)
    assert editions[0] == editions[1]


def test_saint_stephen_openings():
    for rite, pronoun in (("traditional", "thee"), ("contemporary", "you")):
        prayer = (ROOT / f"tec1979collects-{rite}/85.md").read_text()
        assert f"We give {pronoun} thanks, O Lord of glory," in prayer
