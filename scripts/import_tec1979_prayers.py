"""Check or regenerate the additional 1979 prayers from BCP Online (see docs/tec1979.md)."""

import argparse
import html
import re
from pathlib import Path

DEST = Path(__file__).resolve().parents[1] / "tec1979"
BURIAL = "Burial of the Dead"
DYING = "Death, the Departed, and the Communion of Saints"
HEALING = "Rites of Healing"
OFFICE = "At Times of Prayer and Worship"
THANKS = "Thanksgivings"


def read(path):
    source = path.read_text()
    source = re.sub(
        r'<p class="(?:leftfoot|rightfoot|rubric)"[^>]*>.*?</p>',
        " ",
        source,
        flags=re.S,
    )
    source = re.sub(r"<br\s*/?>|</(?:p|td|h\d)>", " ", source)
    return (
        " ".join(html.unescape(re.sub("<[^>]+>", "", source)).split())
        .replace("Amen .", "Amen.")
        .replace("every- where", "everywhere")
    )


def personal(body):
    # The name field consumes the abbreviation point. Keep a sentence stop
    # before the next sentence or at the end of a bold vigil response.
    body = re.sub(r"\bN\.(?= [A-Z]|\*\*$)", "N..", body, flags=re.M)
    return re.sub(
        r"\b(?:he|him|his|brother)\b|\bN\.",
        r"*\g<0>*",
        body.replace("brother (sister)", "brother"),
    )


def prayers(text):
    return [part.strip() + " Amen." for part in text.split("Amen.")[:-1]]


def healing(path):
    text = read(path / "ministration_to_the_sick.html").split("Prayers for the Sick ")[
        -1
    ]
    text = text.replace("Prayers for use by a Sick Person ", "").replace(
        "for you dear Name", "for your dear Name"
    )
    titles = [
        "For a Sick Person",
        "For Recovery from Sickness (1)",
        "For Recovery from Sickness (2)",
        "For a Sick Child (1)",
        "For a Sick Child (2)",
        "Before an Operation (1)",
        "Before an Operation (2)",
        "For Strength and Confidence",
        "For the Sanctification of Illness",
        "For Health of Body and Soul",
        "For Doctors and Nurses",
        "Thanksgiving for a Beginning of Recovery",
        "For Trust in God",
        "In Pain",
        "For Sleep",
        "In the Morning",
    ]
    for i, (title, body) in enumerate(zip(titles, prayers(text), strict=True)):
        label = "" if title.endswith("(2)") else title.removesuffix(" (1)")
        if label and not body.startswith(label + " "):
            raise ValueError(body[:90])
        body = body.removeprefix(label + " ")
        if i < 9 or i == 11:
            body = personal(body)
        tags = (
            [HEALING] if i < 12 else [HEALING + " (Prayers for Use by a Sick Person)"]
        )
        if i == 11:
            tags.append(THANKS)
        yield title, tags, body


def dying(path):
    text = read(path / "death.html")
    near, rest = text.split("Litany at the Time of Death ", 1)
    title = "A Prayer for a Person near Death"
    yield title, [DYING], personal(near.split(title)[1].strip())
    litany, rest = rest.split("A Commendation at the Time of Death ")
    # Keep both forms of the Lord's Prayer in the litany.
    litany = (
        litany.replace("Our Father, who", "\n\nOur Father, who")
        .replace("Our Father in", "\n\n*or*\n\nOur Father in")
        .replace("Let us pray.", "\n\nLet us pray.\n\n")
    )
    litany = re.sub(
        r" (Have mercy on (?:your servant|him)\.|Good Lord, deliver him\.|We beseech you to hear us, good Lord\.|Give him your peace\.|Christ, have mercy\.) ",
        r"<br>\n**\1**\n\n",
        litany,
    )
    yield "Litany at the Time of Death", [DYING], personal(litany.strip())
    commendation, rest = rest.split("A Commendatory Prayer ")
    yield "A Commendation at the Time of Death", [DYING], commendation.strip().replace(
        "; In the Name", ";\n\nIn the Name"
    ).replace(". May your rest", ".\n\nMay your rest")
    prayer, rest = rest.split("Prayers for a Vigil ")
    yield "A Commendatory Prayer", [DYING], personal(prayer.strip())
    vigil = rest.split("Reception of the Body")[0].strip()
    vigil = vigil.replace(" Receive, O Lord", "\n\nReceive, O Lord").replace(
        " Into your hands, O Lord, we commend our brother (sister) N. ",
        "<br>\n**Into your hands, O Lord, we commend our brother (sister) N.**\n\n",
    )
    yield "Prayers for a Vigil", [DYING], personal(vigil)


def burial(path, friday):
    titles = [
        "For All the Saints",
        "For the Faithful Departed",
        "A Commendation",
        "For Growth in God's Service",
        "For Those Who Died in the Service of Our Country",
        "For a Holy Life",
        "For the Communion of Saints",
        "For Pardon and Rest",
        "For Those Who Mourn",
    ]
    for rite in ("I", "II"):
        bodies = prayers(
            read(path / f"Burial{rite}.html").split("Additional Prayers ")[-1]
        )
        if rite == "II":
            titles = [
                titles[1],
                titles[5],
                titles[6],
                None,
                "For Those We Love but See No Longer",
                "For Resurrection to Eternal Life",
                "For the Bereaved",
                titles[8],
            ]
        for title, body in zip(titles, bodies, strict=True):
            if title is None:  # Also the Friday evening collect.
                if body != friday:
                    raise ValueError(
                        "Burial II differs from the Friday evening collect"
                    )
                continue
            if title in ("A Commendation", "For Growth in God's Service"):
                body = personal(body)
            tags = [BURIAL]
            if title.startswith(
                (
                    "For All",
                    "For the Faithful",
                    "For the Communion",
                    "For Those Who Died",
                )
            ):
                tags.append(THANKS)
            yield f"{title} (Rite {rite})", tags, body


def offices(path):
    for number, rite in enumerate(("I", "II"), 1):
        for prefix, office in (("mp", "Morning"), ("ep", "Evening")):
            text = read(path / f"{prefix}{number}.html")
            section = text.split("A Collect for Sundays ")[-1].split(
                "The General Thanksgiving"
            )[0]
            bodies = prayers("A Collect for Sundays " + section)
            if len(bodies) != 10:
                raise ValueError((prefix, rite, len(bodies)))
            for i, body in enumerate(bodies):
                if i < 7:
                    title, body = re.split(
                        r" (?=(?:O |Lord |Almighty |Heavenly |Most |Lighten |Be ))",
                        body,
                        maxsplit=1,
                    )
                    tags = [OFFICE]
                    if prefix == "ep" and i == 1 and rite == "II":
                        tags.append(BURIAL)
                else:
                    title = f"A Prayer for Mission ({i-6})"
                    tags = ["Prayer for Mission"]
                    body = body.split("prayers for mission is added ")[-1]
                    body = re.sub("^or (?:the following|this) ", "", body)
                yield f"{office} Prayer {rite} — {title}", tags, body
        morning = read(path / f"mp{number}.html")
        yield f"The General Thanksgiving (Rite {rite})", [THANKS], prayers(
            morning.split("The General Thanksgiving ")[-1]
        )[0]


def render(root):
    pastoral = root / "PastoralOffices"
    daily = list(offices(root / "DailyOffice"))
    friday = next(
        body
        for title, _, body in daily
        if title == "Evening Prayer II — A Collect for Fridays"
    )
    rows = [
        *healing(pastoral),
        *dying(pastoral),
        *burial(pastoral, friday),
        *daily,
    ]
    if len(rows) != 79 or len({body for _, _, body in rows}) != len(rows):
        raise ValueError("Expected 79 distinct additional prayers")
    for n, (title, tags, body) in enumerate(rows, 85):
        heading = title.split(" — ")[0] if " — " in title else tags[0]
        body = "\n".join(line.strip() for line in body.splitlines())
        body = body.replace("Amen. May *his*", "Amen.\n\nMay *his*").replace(
            "Amen.", "**Amen.**"
        )

        yield DEST / f"{n}.md", f"""---
title: {title}
layout: page
tags: [{", ".join(repr(t) for t in tags)}]
collection_heading: {heading}
source_order: {n}
---

{body}
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    files = dict(render(args.source))
    for path, content in files.items():
        if args.write:
            path.write_text(content)
        elif path.read_text() != content:
            raise SystemExit(f"Mismatch in {path}")
    print(f"{len(files)} additional prayers")
