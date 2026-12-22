// Opens the finished file the way an emailed copy opens: from disk, offline.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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
    assert.equal(await page.locator('.badge-leased').count(), 26);
    assert.equal(await page.locator('.badge-cra').count(), 10);
    assert.doesNotMatch(await page.locator('body').innerText(), /undefined|null|NaN|\{\{/);
    assert.ok((await page.locator('.tile h3, .tile dd').allInnerTexts()).every((t) => t.trim()));
    assert.ok(await page.locator('.disclaimer').isVisible());
    assert.equal(await page.locator('#filters').isVisible(), javaScriptEnabled);
    assert.equal(await page.locator('.key').isVisible(), !javaScriptEnabled);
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

const open = async (width = 1280) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.on('pageerror', (e) => { throw e; });
  await page.goto(url);
  return page;
};
const visibleIds = (page) => page.locator('.tile:visible').evaluateAll((els) => els.map((e) => e.dataset.id));
const box = (page, choice) => {
  const [name, value] = choice.split('=');
  return page.locator(`input[name="${name}"][value="${value}"]`);
};

test('every filter, and combinations, match independent answers from the CSV', async () => {
  const script = fileURLToPath(new URL('expected.py', import.meta.url));
  const cases = JSON.parse(execFileSync('python3', [script], { encoding: 'utf8' }));
  const page = await open();
  assert.equal(await page.locator('#filters input[type=checkbox]').count(), 26);
  assert.equal(cases.filter((c) => c.choices.length === 1).length, 26);
  for (const { choices, ids } of cases) {
    for (const c of choices) await box(page, c).check();
    assert.deepEqual((await visibleIds(page)).sort(), ids, choices.join(' + '));
    assert.match(await page.locator('#count').innerText(), new RegExp(`^Showing ${ids.length} of 210 parcels`));
    if (choices.length === 1) {
      const label = page.locator('label.option', { has: box(page, choices[0]) }).locator('.key-count');
      assert.equal(await label.innerText(), String(ids.length));
    }
    await page.locator('#clear').click();
    assert.equal((await visibleIds(page)).length, 210);
  }
  await page.close();
});

test('search, chips, empty message and Clear all work together', async () => {
  const page = await open();
  await page.locator('#search').fill('Mizner');
  await box(page, 'leased=yes').check();
  assert.equal(await page.locator('.chip').count(), 2);
  const before = (await visibleIds(page)).length;
  assert.ok(before > 0);
  await page.getByRole('button', { name: 'Remove filter: Leased property' }).click();
  assert.equal(await box(page, 'leased=yes').isChecked(), false);
  assert.ok((await visibleIds(page)).length > before);

  await page.locator('#search').fill('<img src=x onerror=alert(1)>');
  assert.equal((await visibleIds(page)).length, 0);
  assert.equal(await page.locator('#chips img').count(), 0);
  assert.ok(await page.locator('#empty').isVisible());
  await page.locator('#search').press('Enter');
  assert.equal(page.url(), url);
  await page.locator('#empty-clear').click();
  assert.equal((await visibleIds(page)).length, 210);
  assert.equal(await page.locator('.chip').count(), 0);
  assert.equal(await page.locator('#clear').isVisible(), false);
  await page.close();
});

test('sorting reorders tiles and keeps the filters', async () => {
  const page = await open();
  const largest = await visibleIds(page);
  await box(page, 'category=parks').check();
  await page.locator('#sort').selectOption('smallest');
  const parks = await page.locator('.tile:visible .tile-acres').allInnerTexts();
  assert.equal(parks.length, 45);
  assert.deepEqual(parks.map(parseFloat), parks.map(parseFloat).sort((a, b) => a - b));
  await page.locator('#clear').click();
  await page.locator('#sort').selectOption('largest');
  assert.deepEqual(await visibleIds(page), largest);
  await page.close();
});

test('filters work by keyboard', async () => {
  const page = await open();
  await page.locator('#search').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  assert.equal((await visibleIds(page)).length, 92);
  await page.close();
});

test('on a phone, filters start closed, open, and lead back to the tiles', async () => {
  const page = await open(360);
  assert.equal(await box(page, 'category=golf').isVisible(), false);
  await page.locator('summary').click();
  await box(page, 'category=golf').check();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.getByRole('button', { name: 'Show 4 parcels' }).click();
  assert.equal(await box(page, 'category=golf').isVisible(), false);
  await page.waitForFunction(() => {
    const top = document.querySelector('#parcels').getBoundingClientRect().top;
    return top >= 0 && top < window.innerHeight;
  });
  assert.equal((await visibleIds(page)).length, 4);
  await page.close();
});
