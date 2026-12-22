import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATEGORIES, cleanLessee, loadParcels, parseCsv, sizeBand, titleCase, zoningGroup } from '../scripts/data.mjs';

const csv = readFileSync(new URL('../data/parcels.csv', import.meta.url), 'utf8');
const parcels = loadParcels(csv);
const tally = (key) => parcels.reduce((t, p) => ({ ...t, [p[key]]: (t[p[key]] ?? 0) + 1 }), {});

test('has 210 unique parcels totaling 1,137.91 acres', () => {
  assert.equal(new Set(parcels.map((p) => p.id)).size, 210);
  assert.equal(parcels.reduce((s, p) => s + p.acres, 0).toFixed(2), '1137.91');
});

test('category, owner, location and zoning counts match the plan', () => {
  assert.deepEqual(tally('category'), {
    general: 92, parks: 45, row: 27, leased: 17, commercial: 9, utility: 7, water: 6, golf: 4, cemetery: 3,
  });
  assert.deepEqual(tally('owner'), { city: 200, cra: 10 });
  assert.deepEqual(tally('location'), { city: 196, county: 14 });
  assert.deepEqual(tally('zoningGroup'), {
    residential: 84, public: 84, downtown: 26, business: 8, industrial: 7, agricultural: 1,
  });
  assert.deepEqual(tally('size'), { xs: 63, s: 35, m: 57, l: 49, xl: 6 });
  assert.equal(CATEGORIES.length, 9);
});

test('size bands include their lower bound', () => {
  assert.deepEqual([0.2499, 0.25, 0.9999, 1, 5, 24.99, 25].map(sizeBand), ['xs', 's', 's', 'm', 'l', 'l', 'xl']);
});

test('every parcel with lessee information is leased, plus two unnamed leaseholds', () => {
  const [header, ...rows] = parseCsv(csv);
  const id = header.indexOf('pcn_formatted'), lessee = header.indexOf('lessee');
  const named = rows.filter((r) => r[lessee]).map((r) => r[id]);
  assert.equal(named.length, 24);
  const leased = new Set(parcels.filter((p) => p.leased).map((p) => p.id));
  assert.equal(leased.size, 26);
  for (const n of named) assert.ok(leased.has(n), n);
  assert.deepEqual(parcels.filter((p) => p.lessee === 'Lessee not listed').map((p) => p.address).sort(),
    ['501 Plaza Real', '590 Plaza Real']);
  assert.ok(parcels.every((p) => p.leased === (p.lessee !== null)));
});

test('sorted largest first', () => {
  assert.ok(parcels.every((p, i) => i === 0 || parcels[i - 1].acres >= p.acres));
});

test('text cleanup changes case and fragments only', () => {
  assert.equal(titleCase('Near NW 2ND AVE'), 'Near NW 2nd Ave');
  assert.equal(titleCase('71 N FEDERAL HWY'), '71 N Federal Hwy');
  assert.equal(cleanLessee('CROCKER MIZNER PARK LESSEE- TAX DEPT C/O'), 'Crocker Mizner Park');
  assert.equal(cleanLessee('HOSPICE BY THE SEA INC LESSEE'), 'Hospice by the Sea Inc');
  assert.equal(cleanLessee('MUNICIPAL COMPLEX'), 'Municipal Complex');
  assert.equal(zoningGroup('XX - MYSTERY'), null);
});

test('CSV parser handles quotes, commas, line breaks and a byte-order mark', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"1, ""x""","2\n3"\r\n'), [['a', 'b'], ['1, "x"', '2\n3']]);
  assert.throws(() => parseCsv('a\n"open'), /never closed/);
});

const lines = csv.trimEnd().split(/\r?\n/);
const broken = (from, to) => [lines[0], lines[3].replace(from, to)].join('\n');
for (const [name, text, message] of [
  ['missing column', csv.replace('pao_url', 'link'), /missing these columns: pao_url/],
  ['duplicate parcel', [lines[0], lines[3], lines[3]].join('\n'), /more than once/],
  ['mismatched link', broken('parcelId=0', 'parcelId=9'), /link does not match/],
  ['unknown description', broken('MUNICIPALLY OWNED', 'CASTLE'), /unrecognized description: "CASTLE"/],
  ['unknown zoning', broken('R-1-B - RESIDENTIAL (LOW)', 'ZZ - NEW'), /unrecognized zoning/],
  ['unknown owner', broken('CITY OF BOCA RATON', 'SOMEONE'), /unrecognized owner/],
  ['bad acres', broken('0.0109', 'abc'), /not a positive number/],
  ['short row', [lines[0], '1,2,3'].join('\n'), /expected 18 columns, found 3/],
  ['no parcels', lines[0], /no parcels/],
]) test(`rejects a CSV with: ${name}`, () => assert.throws(() => loadParcels(text), message));
