import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildFromDisk, escapeHtml, formatAcres, renderTile } from '../scripts/build.mjs';
import { loadParcels } from '../scripts/data.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('docs/index.html');

test('docs/index.html is current (run "npm run build" if this fails)', () => {
  assert.ok(html === buildFromDisk());
});

test('is self-contained: nothing loads from elsewhere', () => {
  assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]*\s(src|href)=/i);
  assert.doesNotMatch(html, /@import|url\(/i);
  const hosts = new Set([...html.matchAll(/https?:\/\/([^/"]+)/g)].map((m) => m[1]));
  assert.deepEqual([...hosts], ['pbcpao.gov']);
});

test('shows the dated, unofficial disclaimer', () => {
  assert.match(html, /Data dated July 24, 2026/);
  assert.match(html, /independent, unofficial/);
});

test('uses no sale dates', () => {
  assert.doesNotMatch(html, /\b\d{1,2}\/\d{1,2}\/\d{4}\b/);
  assert.doesNotMatch(html, /sale date|sold/i);
});

test('data is escaped', () => {
  const [p] = loadParcels(read('data/parcels.csv'));
  const tile = renderTile({ ...p, address: '<img src=x onerror=alert(1)>' });
  assert.ok(!tile.includes('<img'));
  assert.equal(escapeHtml(`<&"'>`), '&lt;&amp;&quot;&#39;&gt;');
});

test('acres keep enough detail for very small parcels', () => {
  assert.equal(formatAcres(181.0494), '181.05 acres');
  assert.equal(formatAcres(0.0071), '0.0071 acres');
  assert.equal(formatAcres(0.152), '0.15 acres');
});

test('text contrast is at least 4.5:1 in every category', () => {
  const lum = (hex) => {
    const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const pairs = [...read('src/styles.css').matchAll(/--cat: (#\w+); --on-cat: (#\w+)/g)];
  assert.equal(pairs.length, 9);
  for (const [, bg, fg] of pairs) {
    const [hi, lo] = [lum(bg), lum(fg)].sort((a, b) => b - a);
    assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, `${fg} on ${bg}`);
  }
});
