# Boca Raton Public Land

A static, single-file web page for browsing 210 parcels owned by the City of Boca Raton or the Boca Raton CRA as filterable, color-coded tiles. Readers are residents and city officials, many of them non-technical and on phones. It is served by GitHub Pages and also emailed as an attachment.

## Hard rules

- **No** backend, database, authentication, accounts, payments, analytics, cookies or `localStorage`.
- **No** photos or maps in this version. Link to the Property Appraiser (`pao_url`) instead.
- `docs/index.html` must be **self-contained** and work from `file://` offline. No CDN, web fonts, `fetch()`, external scripts or styles. The only external URLs are links the reader clicks.
- No runtime dependencies. Playwright is the only dev dependency; ask before adding another.
- Never invent, infer or "fix" parcel facts. Show what the CSV says and report oddities to the user.
- No City seal, logo or wording that implies official City publication or approval. Keep the "independent and unofficial" notice.
- Always show the disclaimer that the data are dated **July 24, 2026**. Change the date only when the user supplies new data and its date.
- Never put `sale_date`, `legal2` or `legal3` in the page, visibly or in embedded data. They stay only in the source CSV.
- The repository is public. Never commit secrets or private contact details.

## Layout

| Path | Purpose |
|---|---|
| `data/parcels.csv` | Source of truth. Replace it whole; never hand-edit |
| `scripts/data.mjs` | Parses, validates and normalizes the CSV. All data rules live here |
| `src/logic.js` | Pure filter, search and sort functions. No DOM |
| `src/app.js` | Control events; shows, hides and reorders tiles. No business rules |
| `src/template.html`, `src/styles.css` | Markup and styling |
| `scripts/build.mjs` | Renders every tile to static HTML and inlines everything |
| `docs/index.html` | **Generated. Never edit by hand.** Commit it; Pages serves it |
| `tests/` | `node:test` for data, logic and page; `crosscheck.py` and `expected.py` independently compare tiles and filter results with the CSV |

## Commands

```bash
npm run build      # validate data, write docs/index.html
npm test           # data and logic tests, build is current, independent cross-check
npm run test:e2e   # browser tests against docs/index.html
```

Run all three before every commit, and commit `docs/index.html` with the source change that produced it.

## Data rules

- **ID:** use `pcn_formatted`. Never use `pcn`; Excel rounded it to scientific notation. Addresses are not unique.
- **Link:** `pao_url` must end in `pcn_formatted` without dashes. The build fails otherwise.
- **Category** (tile color) comes from `description` only:

| Category | `description` values | Count |
|---|---|---:|
| General city-owned | MUNICIPALLY OWNED | 92 |
| Parks & preservation | PARK, PRESERVATION | 45 |
| Right-of-way | RIGHT-OF-WAY | 27 |
| Leased & care facilities | LEASEHOLD INTEREST, RETIREMENT | 17 |
| Commercial & industrial | COMMERCIAL, INDUSTRIAL | 9 |
| Utility | UTILITY | 7 |
| Water / submerged | SUBMERGED | 6 |
| Golf course | GOLF COURSE | 4 |
| Cemetery | PLOTS, PLOTS; LAWN CRYPTS; MAUSOLEUMS; NICHES | 3 |

- **Unknown values:** an unrecognized description or zoning code fails the build. Don't add a silent "Other".
- **Leased property** is separate from category: any non-blank `lessee` (24), or `description` is `LEASEHOLD INTEREST` with no lessee named (2). That is 26 parcels. "MUNICIPAL COMPLEX" and "PALM BEACH COUNTY" count, by the user's decision.
- **Lessee names:** strip the `LESSEE` suffix and what follows it (`- PROP TAX`, `- TAX DEPT C/O`). If leased with no name, show "Lessee not listed".
- **Size bands** include the lower bound and exclude the upper: <0.25, 0.25–1, 1–5, 5–25, 25+.
- **Location** uses `municipality`, although 7 rows disagree with the parcel number prefix.
- **Displayed description** is `description` + " – " + `legal1`, keeping the original `legal1` wording. Legal 1 can stop mid-phrase; the page says so.
- **CRA parcels** (`owner` is `BOCA RATON CRA`) carry a "CRA-owned" label.
- **Not used:** `sale_date`, `legal2`, `legal3`, `pcn`, `page`, `pdf_rows`, and `property_use` (it duplicates `property use code`).

Expected totals for the current CSV: 210 parcels, 1,137.91 acres, 200 City and 10 CRA. If a new CSV changes them, confirm with the user before updating the tests.

## Behavior

- Within a filter group, choices are OR. Between groups, AND. Search is AND with everything.
- Search ignores case and punctuation. Every typed word must start a word in the address, displayed description or lessee. Full street words match abbreviations (Road/Rd). Also, parcel numbers match with or without dashes (six or more digits, or any part with a dash).
- Filters stay hidden unless scripts run; without them the page shows a plain color key and a note.
- The count and total acres always match the visible tiles.

## Code and design

- Plain modern JavaScript, HTML and CSS. Prefer small, readable functions.
- Tiles are static HTML so they show in email previews that block scripts. JavaScript only enhances them.
- The build escapes every data value. In the browser use `textContent`, never `innerHTML`.
- External links use `target="_blank" rel="noopener noreferrer"`.
- Meet WCAG 2.1 AA: 4.5:1 text contrast, visible focus, full keyboard use, native controls, results count announced through `aria-live`. Color always comes with a text label.
- Phone first. No sideways scrolling at 320 px (400% zoom).
- The results bar must never cover the focused control. Printing shows only the visible tiles, the active filters and the disclaimer.
- Use plain language, and explain abbreviations such as CRA.

## Workflow

- Work one slice at a time; each ends working and tested. Pause for user review after slices 2 (tiles), 4 (filter controls) and 6 (publish).
- Never skip or weaken a test to make it pass.
- Don't open a pull request or push to `main` unless the user asks.
