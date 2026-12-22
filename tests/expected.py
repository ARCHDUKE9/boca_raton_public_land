"""Independent answers for the filters, straight from the CSV. Shares no code with the page.

Prints JSON: for each filter choice, the parcel numbers that should be visible.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
with open(ROOT / "data/parcels.csv", newline="", encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))


def ids(test):
    return sorted(r["pcn_formatted"] for r in rows if test(r))


def described(*names):
    return lambda r: r["description"] in names


def acres(low, high):
    return lambda r: low <= float(r["acres"]) < high


def zoned(*codes):
    return lambda r: r["zoning"].split(" - ")[0] in codes


def leased(r):
    return r["lessee"] != "" or r["description"] == "LEASEHOLD INTEREST"


single = {
    "category=general": described("MUNICIPALLY OWNED"),
    "category=parks": described("PARK", "PRESERVATION"),
    "category=row": described("RIGHT-OF-WAY"),
    "category=leased": described("LEASEHOLD INTEREST", "RETIREMENT"),
    "category=commercial": described("COMMERCIAL", "INDUSTRIAL"),
    "category=utility": described("UTILITY"),
    "category=water": described("SUBMERGED"),
    "category=golf": described("GOLF COURSE"),
    "category=cemetery": lambda r: r["description"].startswith("PLOTS"),
    "leased=yes": leased,
    "leased=no": lambda r: not leased(r),
    "size=xs": acres(0, 0.25),
    "size=s": acres(0.25, 1),
    "size=m": acres(1, 5),
    "size=l": acres(5, 25),
    "size=xl": acres(25, 1e9),
    "zoning=residential": lambda r: r["zoning"].startswith(("R-1", "R-2", "R-3", "R-4", "R-5", "R-E", "R3-PUD", "RS", "PUD")),
    "zoning=public": zoned("PL", "REC", "IPF", "PO"),
    "zoning=downtown": zoned("DDRI"),
    "zoning=business": zoned("R-B-1", "LB", "B-1", "B-2"),
    "zoning=industrial": zoned("LIRP", "M-2", "M-3/PID"),
    "zoning=agricultural": zoned("AR"),
    "owner=city": lambda r: r["owner"] == "CITY OF BOCA RATON",
    "owner=cra": lambda r: r["owner"] == "BOCA RATON CRA",
    "location=city": lambda r: r["municipality"] == "BOCA RATON",
    "location=county": lambda r: r["municipality"] == "COUNTY OF PALM BEACH",
}
combos = [
    ["category=parks", "size=l"],
    ["category=parks", "category=utility"],
    ["leased=yes", "size=m", "size=l", "size=xl"],
    ["owner=cra", "leased=no"],
    ["location=county", "category=golf", "size=xl"],
]


def combined(choices):
    groups = {}
    for c in choices:
        groups.setdefault(c.split("=")[0], []).append(single[c])
    return lambda r: all(any(t(r) for t in tests) for tests in groups.values())


print(json.dumps([{"choices": [k], "ids": ids(t)} for k, t in single.items()]
                 + [{"choices": c, "ids": ids(combined(c))} for c in combos]))
