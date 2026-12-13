"""Cross-references from ACNA collect file IDs to prayers for the same day."""

# Inclusive file ranges in Parish Prayers, I. The Church Year.
PARISH_RANGES = {
    5: (61, 67),
    6: (68, 76),
    10: (92, 104),
    11: (105, 106),
    22: (162, 170),
    28: (201, 215),
    29: (216, 220),
    30: (221, 223),
    31: (224, 226),
    32: (227, 236),
    33: (237, 286),
    34: (287, 291),
    37: (292, 307),
    39: (308, 310),
    40: (311, 313),
    49: (342, 357),
    50: (358, 372),
    52: (380, 402),
    54: (403, 413),
    84: (532, 537),
    85: (538, 540),
    86: (541, 542),
    87: (543, 544),
    88: (545, 545),
    89: (546, 547),
    90: (82, 91),
    92: (548, 549),
    93: (550, 551),
    94: (552, 553),
    96: (554, 556),
    97: (557, 558),
    98: (559, 560),
    100: (561, 562),
    101: (563, 564),
    102: (565, 566),
    103: (567, 568),
    104: (569, 570),
    105: (571, 572),
    107: (573, 574),
    109: (575, 575),
    110: (576, 578),
    111: (579, 580),
    113: (581, 581),
    114: (582, 584),
    115: (611, 624),
    117: (342, 357),
}

ADDITIONAL = {
    6: ["parish-occasions/896", "parish-occasions/897"],
    33: ["parish-occasions/899"],
    34: ["acna2019collects/35", "acna2019collects/36"],
    37: ["acna2019collects/38", "parish-occasions/900", "parish-sacraments/940"],
    50: ["parish-occasions/901"],
    52: ["acna2019collects/53", "parish-occasions/902"],
    84: ["parish-year/362", "parish-year/363"],
    106: ["parish-year/587", "parish-year/588"],
    114: ["parish-devotional/1529"],
    115: ["acna2019collects/116"],
    117: ["acna2019collects/118", "coi2004/14"],
}


# ACNA file ID to BCP 1979 file ID. Both language editions share numbering.
# Use the corresponding Christmas night, Christmas day and Easter day texts.
# World Mission Sunday (20) has no dedicated 1979 proper.
TEC_IDS = {
    **dict(zip(range(1, 15), [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])),
    15: 90,
    **{i: i for i in range(16, 20)},
    **{i: i - 1 for i in range(21, 35)},  # Last Epiphany through Holy Saturday
    37: 36,
    **{i: i - 2 for i in range(39, 51)},  # Easter week through Ascension
    51: 50,
    52: 51,
    **{i: i - 1 for i in range(54, 80)},  # Trinity through Proper 25
    80: 112,
    **{i: i - 2 for i in range(81, 90)},
    90: 9,
    **{i: i - 3 for i in range(91, 103)},
    **{i: i - 2 for i in range(103, 115)},
    115: 143,
    117: 150,
}


def calendar_links(pages):
    by_path = {p.url.removesuffix(".html"): p for p in pages}
    links = {}
    for number in range(1, 119):
        collect = by_path.get(f"acna2019collects/{number}")
        if not collect:
            continue
        first, last = PARISH_RANGES.get(number, (1, 0))
        paths = ADDITIONAL.get(number, []) + [
            f"parish-year/{i}" for i in range(first, last + 1)
        ]
        links[number] = {
            "title": collect.title,
            "versions": {
                edition: {"url": page.url, "title": page.title}
                for edition in (
                    "tec1979collects-traditional",
                    "tec1979collects-contemporary",
                )
                if number in TEC_IDS
                and (page := by_path.get(f"{edition}/{TEC_IDS[number]}"))
            },
            "related": [
                [
                    by_path[path].url,
                    by_path[path].title,
                    by_path[path].compat_section_short_title,
                ]
                for path in paths
                if path in by_path
            ],
        }
    return links
