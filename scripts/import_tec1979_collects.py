"""Convert BCP Online's Collects directory to OP Markdown. See docs/tec1979.md."""

import argparse
import html
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RITES = {"t": "Traditional", "c": "Contemporary"}
COUNTS = {"seasons": 82, "holydays": 31, "common": 14, "various": 31}

# Follow the ACNA collection's boundaries, including Whitsunday in Easter.
SEASONS = {
    "First Sunday of Advent": "Advent",
    "The Nativity of Our Lord: Christmas Day": "Christmas",
    "The Epiphany": "Epiphany",
    "Ash Wednesday": "Lent",
    "Sunday of the Passion: Palm Sunday": "Holy Week",
    "Easter Day": "Easter",
    "First Sunday after Pentecost: Trinity Sunday": "Pentecost",
}
# Keep Various Occasions as the index heading, with secondary OP topics.
TOPICS = {
    "At Times of Prayer and Worship": [1, 2, 3, 4, 6, 9],
    "Sacraments and Ordinances": [5, 10, 11],
    "The Church": [7, 12, 13, 14, 15],
    "Burial of the Dead": [8],
    "Prayer for Mission": [16],
    "The Nation": [17],
    "The World": [18],
    "Creation": [19],
    "Rites of Healing": [20],
    "Social Order": [21, 22, 23, 24, 25],
}
OCCASIONS = {n: tag for tag, numbers in TOPICS.items() for n in numbers}


def plain(fragment):
    fragment = re.sub(r"-<br\s*/?>\s*", "-", fragment)
    fragment = re.sub(r"<br\s*/?>", " ", fragment)
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", fragment)).split())


def normalize(body, common=False):
    # Only marked names are fields. "Thy Name" and named saints are literal.
    body = re.sub(r"<em>(Name|N\.)</em>", "*N.*", body)
    body = re.sub(r"<em>(he|him|his|himself|brother)</em>", r"*\1*", body)
    body = plain(body)
    body = re.sub(
        r"\(or (?:\*N\.\*|N\.), or NN\.\)", "(or *N.*, or *N.* and *N.*)", body
    )
    if common:
        # The two editions differ in emphasis. Only these references refer
        # to the commemorated person (not Christ).
        body = re.sub(r"\bher (?=triumph|example)", "*his* ", body)
        body = re.sub(r"(?<!\*)\bhis (?=example|holy life)", "*his* ", body)
        body = re.sub(r"(?<=remember )him\b|(?<=with )him\b", "*him*", body)
        # OP treats underscores as a personal name. These blanks are places/peoples.
        body = re.sub(r"_{2,}", "…", body)
    body = body.replace("[", r"\[").replace("]", r"\]")
    if re.search(r"__|\bNN\.|(?<!\*)\bN\.|(?<!\*)\b(?:servant|martyr) Name\b", body):
        raise ValueError(f"Unresolved template field in {body}")
    if body.count("Amen.") != 1 or not body.endswith(" Amen."):
        raise ValueError(f"Invalid collect ending in {body}")
    return body.removesuffix("Amen.") + "**Amen.**"


def parse(source, section):
    title = subtitle = tag = ""
    pending = []
    for attrs, fragment in re.findall(r"<p\b([^>]*)>(.*?)</p>", source, re.S):
        if "class=" in attrs:
            continue  # navigation, rubrics and page furniture
        text = plain(fragment)
        heading = re.search(r"<(?:strong|b)>(.*?)</(?:strong|b)>", fragment, re.S)
        if heading:
            if pending:
                raise ValueError(f"Unfinished {title}: {pending}")
            title = plain(heading[1])
            date = plain(fragment[heading.end() :])
            subtitle = ""
            if section == "seasons":
                tag = SEASONS.get(title, tag)
            elif section == "holydays":
                tag = "Other Feasts"
            elif section == "common":
                tag = "Commons of Commemoration"
            elif section == "various":
                number, title = title.split(". ", 1)
                topic = OCCASIONS[int(number)]
                tag = f"Various Occasions, {topic}"
            if date:
                title += f" ({date})"
            continue
        if not text or "Preface" in text or "<small>" in fragment:
            continue
        if re.match(r"I+\. ", text):
            subtitle = " — " + text.split(". ", 1)[1]
            continue
        pending.append(fragment)
        if text.endswith("Amen."):
            if not title or not tag:
                raise ValueError(f"Missing heading or category for {text}")
            body = normalize(" ".join(pending), section == "common")
            topic = (
                "Various Occasions, Social Order"
                if subtitle == " — For Commerce and Industry"
                else tag
            )
            yield title + subtitle, topic, body
            pending.clear()
    if pending:
        raise ValueError(f"Unfinished {title}: {pending}")


def read_rite(directory, rite):
    rows = []
    for section, count in COUNTS.items():
        path = directory / f"{section}{rite}.html"
        source = path.read_text(encoding="utf-8")
        entries = list(parse(source, section))
        if len(entries) != count or source.count("Amen.") != count:
            raise ValueError(f"{path}: expected {count} collects, found {len(entries)}")
        rows.extend(entries)
    return rows


def generate(directory):
    rites = {code: read_rite(directory, code) for code in RITES}
    titles = Counter(row[0] for row in rites["t"])
    occurrences = Counter()
    pages = {}
    for n, pair in enumerate(zip(*rites.values(), strict=True), 1):
        title, tags, _ = pair[0]
        fields = [re.findall(r"\*\w+\.?\*", row[2]) for row in pair]
        if fields[0] != fields[1]:
            raise ValueError(f"Unpaired fields in {title}: {fields}")
        if pair[0][:2] != pair[1][:2]:
            raise ValueError(f"Unpaired collect {n}: {pair[0][:2]} / {pair[1][:2]}")
        occurrences[title] += 1
        if titles[title] > 1:
            title += f" ({occurrences[title]})"
        for rite, (_, _, body) in zip(RITES.values(), pair):
            # BCP Online, holydayst.html line 53, drops the final e in "thee".
            if rite == "Traditional" and title == "Saint Stephen (December 26)":
                body = body.replace(
                    "We give the thanks, O Lord of glory,",
                    "We give thee thanks, O Lord of glory,",
                    1,
                )
            path = Path(f"tec1979collects-{rite.lower()}") / f"{n}.md"
            markdown = f"""---
title: {json.dumps(title, ensure_ascii=False)}
layout: page
tags: [{tags}]
source_order: {n}
---

{body}
"""
            pages[path] = markdown
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="BCP-Source/Collects")
    parser.add_argument(
        "--write", action="store_true", help="overwrite the numbered Markdown files"
    )
    args = parser.parse_args()
    try:
        pages = generate(args.directory)
    except (ValueError, KeyError, OSError) as error:
        parser.error(str(error))
    changed = []
    for path, text in pages.items():
        target = ROOT / path
        if not target.exists() or target.read_text(encoding="utf-8") != text:
            changed.append(str(path))
            if args.write:
                target.parent.mkdir(exist_ok=True)
                target.write_text(text, encoding="utf-8")
    if changed and not args.write:
        raise SystemExit("Differences:\n" + "\n".join(changed))
    print(f"Verified {len(pages)} collects, wrote {len(changed)} files.")


if __name__ == "__main__":
    main()
