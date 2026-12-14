"""Import the American 1928 propers in book order. See docs/tec1928.md."""

import argparse
import hashlib
import json
import re
import subprocess
import unicodedata
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

DEST = Path(__file__).resolve().parents[1] / "tec1928collects"
EPUB_SHA256 = "fbee485f5f8176c8342c85742f8193e609d4dfd326f4dfaab1754edb97e30d9f"

# Each boundary starts a run in the EPUB's reading order.
TOPICS = {
    "Lectionary": "Advent",
    "Christmas": "Christmas",
    "StephenDec26": "Christmas, Other Feasts",
    "Christmas1": "Christmas",
    "Epiphany": "Epiphany",
    "Septuagesima": "The Church’s Year",
    "AshWednesday": "Lent",
    "PalmSunday": "Holy Week",
    "Easter": "Easter",
    "Pentecost": "Pentecost",
    "AndrewNov30": "Other Feasts",
    "ASaint": "Commons of Commemoration",
    "DedicationOfChurch": "Various Occasions, The Church",
    "RogationDays": "Various Occasions, Creation",
    "IndependenceDayJul4": "Various Occasions, The Nation",
    "ThanksgivingDay": "Various Occasions, Thanksgivings",
    "Marriage": "Various Occasions, Sacraments and Ordinances",
    "Burial": "Various Occasions, Burial of the Dead",
}
EXTRA = {
    "Christmas": 2,
    "GoodFriday": 3,
    "Easter": 2,
    "Pentecost": 2,
    "ASaint": 2,
    "Burial": 2,
}
FIRST_COMMUNION = {"Christmas", "Easter", "Pentecost"}


def chapter(book, key):
    raw = book.read(f"OEBPS/Text/{key}.xhtml").replace(b"&nbsp;", b" ")
    root = ElementTree.fromstring(raw)

    def texts(tag):
        return [
            " ".join("".join(el.itertext()).split())
            for el in root.iterfind(".//{*}" + tag)
        ]

    headings = texts("h3")
    date = ""
    if headings[-1].startswith("["):
        date = " (" + headings.pop().strip("[.]") + ")"
    title = (
        headings[0] if key in ("EmberDaysFourSeasons", "RogationDays") else headings[-1]
    )
    title = title.rstrip(".") + date
    paragraphs = texts("p")
    prayers = []
    for i, text in enumerate(paragraphs):
        if text in ("The Collect.", "The Collects."):
            # Repeated headings mark the first-Communion alternatives. Other
            # multiple collects share a heading, sometimes separated by a rubric.
            count = 1 if key in FIRST_COMMUNION else EXTRA.get(key, 1)
            prayers.extend(paragraphs[i + 1 : i + 1 + count])
    if len(prayers) != EXTRA.get(key, 1) or any(
        not p.endswith(" Amen.") for p in prayers
    ):
        raise ValueError(f"Unexpected collect structure for {key}")
    for i, prayer in enumerate(prayers, 1):
        label = title
        if key in FIRST_COMMUNION:
            if i == 2:
                label += " (First Communion)"
                if key == "Christmas" and prayer.startswith("GOD,"):
                    prayer = "O " + prayer  # initial omitted in the EPUB
        elif len(prayers) > 1:
            label += f" ({i})"
        yield label, prayer


def pdf_text(path):
    # Printed pp. 90–268. Remove running heads before joining split prayers.
    text = subprocess.check_output(
        ["pdftotext", "-layout", "-f", "97", "-l", "275", path, "-"], encoding="utf-8"
    )
    return letters(" ".join(" ".join(p.splitlines()[1:]) for p in text.split("\f")))


def letters(text):
    return re.sub("[^a-z]", "", unicodedata.normalize("NFKC", text).lower())


def generate(epub, pdf):
    if hashlib.sha256(epub.read_bytes()).hexdigest() != EPUB_SHA256:
        raise ValueError(
            "Expected the 2010 seventh-edition EPUB documented in docs/tec1928.md"
        )
    reference = pdf_text(pdf)
    pages = {}
    heading = ""
    with ZipFile(epub) as book:
        package = ElementTree.fromstring(book.read("OEBPS/content.opf"))
        keys = [
            item.attrib["idref"].removesuffix(".xhtml")
            for item in package.iterfind(".//{*}itemref")
        ]
        topic = ""
        for key in keys[keys.index("Lectionary") : keys.index("BaptismEtAl")]:
            if key in TOPICS:
                topic = TOPICS[key]
                heading = ""
            if key == "Septuagesima":
                heading = "Pre-Lenten Season"
            if key == "TrinitySun":
                heading = "Trinity Season"
            for title, body in chapter(book, key):
                before, found, reference = reference.partition(letters(body))
                if not found or (
                    before
                    and not before.endswith(("thecollect", "thecollects", "orthis"))
                ):
                    raise ValueError(f"Check {title} against the Standard Book")
                body = body.replace("[Saint ——]", r"\[Saint *N.*\]")
                if key == "Burial":
                    body = body.replace(
                        "grant him an entrance", "grant *him* an entrance"
                    )
                body = body.removesuffix("Amen.") + "**Amen.**"
                number = len(pages) + 1
                group = f"collection_heading: {heading}\n" if heading else ""
                pages[f"{number}.md"] = (
                    f"---\ntitle: {json.dumps(title, ensure_ascii=False)}\nlayout: page\n"
                    f"tags: [{topic}]\n{group}source_order: {number}\n---\n\n{body}\n"
                )
    if len(pages) != 107:
        raise ValueError(f"Expected 107 collects, found {len(pages)}")
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("epub", type=Path)
    parser.add_argument("pdf", type=Path)
    parser.add_argument(
        "--write", action="store_true", help="replace numbered Markdown files"
    )
    args = parser.parse_args()
    pages = generate(args.epub, args.pdf)
    changed = []
    for name, text in pages.items():
        target = DEST / name
        if not target.exists() or target.read_text(encoding="utf-8") != text:
            changed.append(name)
            if args.write:
                target.write_text(text, encoding="utf-8")
    if changed and not args.write:
        raise SystemExit("Differences: " + ", ".join(changed))
    print(
        f"Verified {len(pages)} collects against the Standard Book. Updated {len(changed)} files."
    )


if __name__ == "__main__":
    main()
