import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toRecord } from '../scripts/build.mjs';
import { loadParcels } from '../scripts/data.mjs';
import { filterParcels, sortParcels, summarize } from '../src/logic.js';

const records = loadParcels(readFileSync(new URL('../data/parcels.csv', import.meta.url), 'utf8')).map(toRecord);
const count = (filters) => filterParcels(records, filters).length;
const find = (search) => filterParcels(records, { search }).map((r) => r.id);

test('no choices shows everything', () => {
  assert.equal(count({}), 210);
  assert.equal(count({ search: '   ', category: [] }), 210);
});

test('choices widen within a group and narrow between groups', () => {
  assert.equal(count({ category: ['parks'] }), 45);
  assert.equal(count({ category: ['parks', 'utility'] }), 52);
  assert.equal(count({ category: ['parks'], size: ['l'] }), 22);
  assert.equal(count({ category: ['cemetery'], owner: ['cra'] }), 0);
});

test('search finds an exact address, in any case', () => {
  assert.deepEqual(find('71 n federal hwy'), ['06-43-47-20-27-002-0060']);
});

test('search accepts full street words', () => {
  assert.ok(find('glades rd').length > 0);
  assert.deepEqual(find('Glades Road'), find('glades rd'));
  assert.deepEqual(find('71 North Federal Highway'), find('71 n federal hwy'));
});

test('search finds parcel numbers with or without dashes, whole or partial', () => {
  const id = '06-43-47-20-27-002-0060';
  assert.deepEqual(find(id), [id]);
  assert.deepEqual(find('06434720270020060'), [id]);
  assert.ok(find('06-43-47-20').includes(id));
});

test('search covers lessee and Legal 1, and combines with filters', () => {
  assert.equal(find('humane').length, 9);
  assert.equal(find("children's museum").length, 1);
  assert.ok(find('lift station').length > 0 || find('pumping').length > 0);
  assert.equal(count({ search: 'mizner', owner: ['cra'] }), 10);
});

test('odd input is harmless', () => {
  for (const q of ['.*', '((', '<script>', '\\', '---', '💧']) assert.deepEqual(find(q), [], q);
});

test('sorting keeps every parcel and does not change the original', () => {
  const before = records.map((r) => r.id);
  for (const order of ['largest', 'smallest', 'street']) {
    assert.equal(new Set(sortParcels(records, order).map((r) => r.id)).size, 210);
  }
  assert.deepEqual(records.map((r) => r.id), before);
  assert.deepEqual(sortParcels(records, 'largest').map((r) => r.id), before);
  assert.equal(sortParcels(records, 'smallest')[0].acres, 0.0071);
});

test('street sort ignores house numbers and "Near", and counts 2nd before 12th', () => {
  const make = (address, id) => ({ id, address, acres: 1 });
  const sorted = sortParcels([make('NW 12th Ave', '1'), make('9 Zed Rd', '2'), make('Near NW 2nd Ave', '3'),
    make('1000 Banyan Trl', '4'), make('200 NW 2nd Ave', '5')], 'street');
  assert.deepEqual(sorted.map((r) => r.id), ['3', '5', '1', '4', '2']);
});

test('summary text', () => {
  assert.equal(summarize(records, 210), 'Showing 210 of 210 parcels, 1,137.91 acres');
  assert.equal(summarize([], 210), 'Showing 0 of 210 parcels, 0.00 acres');
});
