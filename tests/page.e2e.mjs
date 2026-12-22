// Opens the finished file the way an emailed copy opens: from disk, offline.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL('../docs/index.html', import.meta.url).href;
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

for (const javaScriptEnabled of [true, false]) {
  test(`shows all 210 tiles offline, JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, async () => {
    const context = await browser.newContext({ offline: true, javaScriptEnabled });
    const page = await context.newPage();
    const errors = [], requests = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', (r) => requests.push(r.url()));
    await page.goto(url);
    assert.equal(await page.locator('.tile').count(), 210);
    assert.equal(await page.locator('.tile-link').count(), 210);
    assert.equal(await page.getByText('Leased property', { exact: true }).count(), 26);
    assert.equal(await page.getByText('CRA-owned', { exact: true }).count(), 10);
    assert.doesNotMatch(await page.locator('body').innerText(), /undefined|null|NaN|\{\{/);
    assert.ok((await page.locator('.tile h3, .tile dd').allInnerTexts()).every((t) => t.trim()));
    assert.ok(await page.locator('.disclaimer').isVisible());
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, [url]);
    await context.close();
  });
}

for (const width of [360, 768, 1280]) {
  test(`no sideways scrolling at ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.goto(url);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.close();
  });
}
