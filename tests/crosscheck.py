"""Independent check: compares every tile in docs/index.html with its CSV row.

Shares no code with the build, so a mistake there cannot hide itself.
"""
import csv
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Tiles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tiles, self.where, self.term = [], None, None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "data-id" in a:
            self.tiles.append({"id": a["data-id"], "badges": [], "facts": {}})
        if not self.tiles:
            return
        cls = a.get("class", "")
        if tag == "a" and cls == "tile-link":
            self.tiles[-1]["url"] = a["href"]
        self.where = "badge" if cls.startswith("badge ") else cls if cls in ("tile-category", "tile-acres") else tag

    def handle_endtag(self, tag):
        self.where = None

    def handle_data(self, text):
        if not self.tiles or not self.where:
            return
        t = self.tiles[-1]
        if self.where == "badge":
            t["badges"].append(text)
        elif self.where == "dt":
            self.term = text
        elif self.where == "dd":
            t["facts"][self.term] = text
        elif self.where in ("h3", "tile-category", "tile-acres"):
            t[self.where] = text


with open(ROOT / "data/parcels.csv", newline="", encoding="utf-8-sig") as f:
    rows = {r["pcn_formatted"]: r for r in csv.DictReader(f)}
parser = Tiles()
parser.feed((ROOT / "docs/index.html").read_text(encoding="utf-8"))

errors = []
if sorted(t["id"] for t in parser.tiles) != sorted(rows):
    errors.append("the parcels on the page and in the CSV are not the same set")
for t in parser.tiles:
    r = rows.get(t["id"])
    if r is None:
        continue
    facts = t["facts"]
    shown = float(t["tile-acres"].split()[0].replace(",", ""))
    checks = {
        "address": t["h3"].upper() == r["address"].upper(),
        "acres": abs(shown - float(r["acres"])) <= 0.005001,
        "link": t["url"] == r["pao_url"],
        "description": facts["Description"].upper() == f"{r['description']} – {r['legal1']}".upper(),
        "zoning": r["zoning"].startswith(facts["Zoning"] + " ("),
        "use code": facts["Use code"] == r["property use code"],
        "owner": facts["Owner"].upper() == r["owner"],
        "CRA label": ("CRA-owned" in t["badges"]) == ("CRA" in r["owner"]),
        "location": ("County" in facts["Location"]) == ("COUNTY" in r["municipality"]),
        "leased label": ("Leased property" in t["badges"]) == (r["lessee"] != "" or r["description"] == "LEASEHOLD INTEREST"),
        "lessee": r["lessee"].startswith(facts["Lessee"].upper()) if r["lessee"]
                  else facts.get("Lessee") in (None, "Lessee not listed"),
    }
    errors += [f"{t['id']}: {name} does not match the CSV" for name, ok in checks.items() if not ok]

if errors:
    raise SystemExit("Cross-check FAILED\n  " + "\n  ".join(errors))
print(f"Cross-check passed: {len(parser.tiles)} tiles match the CSV")
