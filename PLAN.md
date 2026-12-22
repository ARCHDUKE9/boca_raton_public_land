# Boca Raton Public Land: build plan

**Status: approved with changes on December 22, 2026. Slices 1 and 2 are built; slice 2 is awaiting review.**

## 1. What you will get

One web page showing all 210 parcels in your CSV (1,137.91 acres) as color-coded tiles. Visitors can search, filter and sort them, and each tile links to its Property Appraiser record.

The whole site is **one file, `index.html`**, with the data, styling and code inside it. You can share it in two ways:

| How | Best for | Limits |
|---|---|---|
| **Email the GitHub Pages link** (recommended) | Everyone, especially phones | Needs internet |
| **Attach `index.html`** | People who want an offline copy | Some email systems block `.html` attachments, and phone previews may show the tiles without working filters. Property Appraiser links still need internet. |

**Not included:** backend, database, saved data, accounts, payments, photos, map, analytics, or anything loaded from another website.

## 2. What I found in the CSV

The file is in good shape: 210 unique parcels, no broken rows, and every link matches its parcel number. These points affect the design:

| Finding | What I propose |
|---|---|
| `pcn` is damaged by Excel (`6.43472E+15`); 210 parcels collapse to 13 values | Ignore it and use `pcn_formatted`, which is intact |
| **92 parcels (44%) are described only as "MUNICIPALLY OWNED"**, though the legal text of some names a library, a lift station or a preservation area | Category stays "General city-owned". The Legal 1 text is added to the description, so more detail shows on the tile. No parcel is reclassified by guessing. |
| **10 parcels are owned by the Boca Raton CRA**, not the City | Included, with a "CRA-owned" label on the tile and an owner filter |
| 131 addresses have no street number, and 39 of those say "Near ..." | Show as written, and always show the parcel number |
| Four street addresses are shared by more than one parcel (e.g. 201 Plaza Real) | Identify tiles by parcel number, never by address |
| 24 parcels have lessee information. Three of those entries are not marked "LESSEE" in the CSV ("MUNICIPAL COMPLEX" twice, "PALM BEACH COUNTY") | All 24 are labeled "Leased property". Mailing fragments ("TAX DEPT C/O") are removed from displayed names. |
| 2 more parcels are described as "LEASEHOLD INTEREST" but name no lessee (501 and 590 Plaza Real) | Also labeled "Leased property", with "Lessee not listed", for 26 in total |
| Legal 1 is only the first line of a longer legal description, so it sometimes stops mid-phrase | Legal 2 and Legal 3 are ignored as directed; a note on the page says the text may be cut off |
| For 7 parcels, `municipality` disagrees with the parcel number prefix (`06` city, `00` unincorporated) | Show the CSV value; list the 7 for you to check |
| `property_use` repeats `property use code`; `page` and `pdf_rows` look like leftovers from PDF extraction | Show the use once and leave out the other two |

I could not open the Property Appraiser site from here, so the links are checked for format only. Slice 6 covers testing them live.

## 3. The page

**Top:** title, short explanation, and a disclaimer: the data are dated July 24, 2026, and the page is independent and unofficial. No City seal, logo or branding.

**Tile:**

```
┌───────────────────────────────────────┐
│ LEASED & CARE FACILITIES              │  color band + written label
├───────────────────────────────────────┤
│ 71 N Federal Hwy                      │
│ 0.61 acres        [Leased property]   │
│ Description  Leasehold interest –     │  Description + Legal 1
│              BOCA RATONE LAND COS DEV │
│ Lessee       Boca Raton Historical…   │  leased tiles only
│ Zoning       DDRI - DOWNTOWN DDRI     │
│ Owner        City of Boca Raton       │
│ Parcel no.   06-43-47-20-27-002-0060  │
│ View Property Appraiser record ↗      │
└───────────────────────────────────────┘
```

Sale date, Legal 2 and Legal 3 do not appear anywhere on the page.

**Colors** follow the `description` column. Every tile also carries the written label, so color is never the only cue.

| Category | CSV descriptions | Parcels | Color |
|---|---|---:|---|
| General city-owned | Municipally owned | 92 | Slate |
| Parks & preservation | Park, Preservation | 45 | Green |
| Right-of-way | Right-of-way | 27 | Amber |
| Leased & care facilities | Leasehold interest, Retirement | 17 | Purple |
| Commercial & industrial | Commercial, Industrial | 9 | Red |
| Utility | Utility | 7 | Orange-brown |
| Water / submerged | Submerged | 6 | Blue |
| Golf course | Golf course | 4 | Teal |
| Cemetery | Plots (both variants) | 3 | Gray |
| **Total** | | **210** | |

**Filters**
- **Search:** address, parcel number (with or without dashes), description (including Legal 1), lessee
- **Category:** the nine above; doubles as the color key
- **Size:** under ¼ acre (63), ¼ to 1 (35), 1 to 5 (57), 5 to 25 (49), 25+ (6)
- **Zoning group:** residential (84), public/recreation/institutional (84), downtown (26), business (8), industrial (7), agricultural (1)
- **Leased property:** yes (26) or no (184). This includes leased parcels in other categories, such as Mizner Park's commercial parcels.
- **Owner:** City (200) or CRA (10)
- **Location:** City of Boca Raton (196) or unincorporated county (14)

Choices within one filter widen the results (Park *or* Utility); different filters narrow them (Park *and* 5 to 25 acres).

**Sort:** largest (default), smallest, address.
**Always visible:** "Showing 22 of 210 parcels · total acres", plus Clear all.

## 4. How it is built

```
data/parcels.csv      your CSV, unedited; the only source of data
src/                  template.html, styles.css; logic.js, app.js from slice 3 on
scripts/              data.mjs checks and cleans the CSV; build.mjs makes the page
docs/index.html       finished file: what Pages serves and you email
tests/                automated tests
CLAUDE.md, README.md
```

It uses plain HTML, CSS and JavaScript with no framework. The tiles are written straight into the file, so they show even where scripts are blocked; scripts only add filtering. To update the data, replace the CSV, run the build and push. The build stops with a clear message if the data is wrong, including when it meets a category or zoning code it doesn't recognize.

## 5. Build slices

Each slice ends in something working and tested. I would pause for your review after **slices 2, 4 and 6**.

| # | Slice | What works at the end | Tests before moving on |
|---|---|---|---|
| 1 | **Data** | CSV becomes clean records, with categories, zoning groups, leased flag, readable names | 210 unique parcels; 1,137.91 acres; category counts match section 3; links match parcel numbers; deliberately broken CSVs are rejected |
| 2 | **Tiles** ⏸ | All 210 tiles in color, with labels and links, in a single file | 210 tiles appear; no "undefined" or empty labels; every link present; opens by double-click with internet off |
| 3 | **Filter logic** | Filter, search and sort rules, separate from the screen | Each filter alone matches the counts above; combinations (parks of 5 to 25 acres = 22); no-match case; sort order |
| 4 | **Filter controls** ⏸ | Visitors can use the filters; live count, active filters, Clear all, "no matches" message | Real-browser tests click each control and compare tiles with the count; Clear all restores 210; symbols or code typed in search do no harm |
| 5 | **Readability & access** | Phone, tablet and desktop layouts; keyboard and screen reader support; clean printing | 360, 768 and 1280 px widths with no sideways scrolling; keyboard-only run; text contrast of at least 4.5:1; 200% zoom |
| 6 | **Publish & share** ⏸ | Live on GitHub Pages, README, suggested email text | Checklist below |

## 6. How we test for errors

**Automatic, every slice:** data checks, logic tests, and browser tests in Chromium. One test also confirms the finished file matches the current CSV and code, so an outdated copy can't be published unnoticed.

**Independent count:** I compare the page's results with counts taken directly from the CSV by a separate script, so a mistake in the page's logic can't hide itself.

**By hand, before launch (about 20 minutes, mostly yours):**
1. Open 12 Property Appraiser links, at least one per category, and confirm the parcel number and address match.
2. Compare 5 tiles with their CSV rows.
3. Open the live link on an iPhone, an Android phone, and in Chrome, Edge and Safari.
4. Email yourself both the link and the attachment. Ideally, have one City contact confirm that the attachment gets through.
5. Ask someone new to the page to find "leased parcels over 1 acre" without help.

## 7. Decisions made

1. **CRA parcels:** all 10 included and labeled.
2. **Colors:** the nine categories by Description are approved.
3. **Data date:** July 24, 2026, shown in the page's disclaimer.
4. **Branding:** no City seal, and nothing suggesting official sanction.
5. **Fields:** Legal 1 is appended to Description. Legal 2, Legal 3 and sale date are not used.
6. **Leases:** every parcel with lessee information is a "Leased property" and can be filtered.
7. **GitHub:** `main` exists with a starter README. Work happens on `claude/gifted-franklin-eq8pni`. You merge to `main` and turn on Pages (Settings → Pages → `main`, `/docs`) in slice 6.

The repository is **public**, so the CSV, including lessee names, will be visible to anyone once pushed.
