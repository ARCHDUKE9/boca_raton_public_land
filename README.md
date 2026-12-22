# Boca Raton Public Land

A simple web page for browsing parcels of land owned by the City of Boca Raton and the Boca Raton CRA (Community Redevelopment Agency).

This is an independent, unofficial project. It is not produced, reviewed or endorsed by the City of Boca Raton.

## Sharing

The finished page is `docs/index.html`. It is one self-contained file: open it in any browser, attach it to an email, or serve it with GitHub Pages.

The data are dated July 24, 2026.

## Updating the data

1. Replace `data/parcels.csv` with a file that has the same column names.
2. Change `DATA_DATE` in `scripts/data.mjs`.
3. Run the commands below. The build stops and lists the problems if the data are not valid. Tests that check totals need updating when the totals really have changed.

```bash
npm install
npm run build
npm test
npm run test:e2e
```

Requires Node.js 20 or later and Python 3. The browser tests also need `npx playwright install chromium` once.

See `PLAN.md` for the build plan and `CLAUDE.md` for the project rules.
