from pathlib import Path
from io import BytesIO
from zipfile import ZipFile

import pytest
import yaml

from tests.module_loader import load_script_module

importer = load_script_module("import_tec1928_collects")
ROOT = Path(__file__).resolve().parents[1]


def test_christmas_alternative():
    with ZipFile(BytesIO(), "w") as book:
        book.writestr(
            "OEBPS/Text/Christmas.xhtml",
            """
        <html xmlns="http://www.w3.org/1999/xhtml"><body>
        <h3>CHRISTMASTIDE.</h3><h3>Christmas&nbsp;Day.</h3><h3>[December 25.]</h3>
        <p>The Collect.</p><p>ALMIGHTY God. Amen.</p>
        <p>The Gospel.</p><p>Reading. Amen.</p>
        <p>The Collect.</p><p>GOD, who makest us glad. Amen.</p>
        </body></html>""",
        )
        assert list(importer.chapter(book, "Christmas")) == [
            ("Christmas Day (December 25)", "ALMIGHTY God. Amen."),
            (
                "Christmas Day (December 25) (First Communion)",
                "O GOD, who makest us glad. Amen.",
            ),
        ]
        book.writestr(
            "OEBPS/Text/GoodFriday.xhtml",
            "<html><h3>Good Friday.</h3><p>The Collects.</p><p>O God. Amen.</p></html>",
        )
        with pytest.raises(ValueError, match="Unexpected collect structure"):
            list(importer.chapter(book, "GoodFriday"))


def test_book_order_and_topics():
    known = set()
    for path in ROOT.glob("*/[0-9]*.md"):
        if path.parent != importer.DEST:
            for line in path.read_text().splitlines():
                if line.startswith("tags: ["):
                    known.update(yaml.safe_load(line)["tags"])
    titles = []
    for path in sorted(importer.DEST.glob("[0-9]*.md"), key=lambda p: int(p.stem)):
        _, front, prayer = path.read_text().split("---", 2)
        metadata = yaml.safe_load(front)
        assert int(path.stem) == metadata["source_order"] == len(titles) + 1
        titles.append(metadata["title"])
        assert metadata["tags"] and set(metadata["tags"]) <= known
        assert prayer.count("Amen.") == 1 and prayer.rstrip().endswith("**Amen.**")
        assert "——" not in prayer
    assert len(titles) == len(set(titles)) == 107
    assert titles[33:36] == [f"Good Friday ({i})" for i in (1, 2, 3)]
    assert titles[77] == "The Sunday next before Advent"
