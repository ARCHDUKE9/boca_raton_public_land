// Builds docs/index.html: one self-contained page with every tile already in it.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, DATA_DATE, loadParcels } from './data.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Two decimals normally; four for slivers that would otherwise lose their meaning. */
export function formatAcres(acres) {
  const digits = acres < 0.1 ? 4 : 2;
  return `${acres.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })} acres`;
}

export function renderTile(p) {
  const e = escapeHtml;
  const category = CATEGORIES.find((c) => c.id === p.category);
  const badges = [
    p.leased && '<li class="badge badge-leased">Leased property</li>',
    p.owner === 'cra' && '<li class="badge badge-cra">CRA-owned</li>',
  ].filter(Boolean).join('');
  const facts = [
    ['Description', p.description],
    p.leased && ['Lessee', p.lessee],
    ['Zoning', p.zoning],
    ['Use code', p.use],
    ['Owner', p.ownerLabel],
    ['Location', p.locationLabel],
    ['Parcel no.', p.id],
  ].filter(Boolean);

  return `<li class="tile cat-${p.category}" data-id="${e(p.id)}">
<p class="tile-category">${e(category.label)}</p>
<div class="tile-body">
<h3>${e(p.address)}</h3>
<p class="tile-acres">${formatAcres(p.acres)}</p>
${badges ? `<ul class="badges">${badges}</ul>\n` : ''}<dl>
${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('\n')}
</dl>
<a class="tile-link" href="${e(p.url)}" target="_blank" rel="noopener noreferrer">View Property Appraiser record<span class="visually-hidden"> for parcel ${e(p.id)} (opens in a new tab)</span></a>
</div>
</li>`;
}

function renderKey(parcels) {
  return CATEGORIES.map((c) => {
    const count = parcels.filter((p) => p.category === c.id).length;
    return `<li class="cat-${c.id}"><span class="swatch" aria-hidden="true"></span>${escapeHtml(c.label)} <span class="key-count">${count}</span></li>`;
  }).join('\n');
}

export function renderPage(csvText, template, styles) {
  const parcels = loadParcels(csvText);
  const total = parcels.reduce((sum, p) => sum + p.acres, 0);
  const slots = {
    STYLES: styles.trim(),
    DATA_DATE,
    COUNT: parcels.length.toLocaleString('en-US'),
    TOTAL_ACRES: total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    KEY: renderKey(parcels),
    TILES: parcels.map(renderTile).join('\n'),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in slots)) throw new Error(`The template uses an unknown slot: ${name}`);
    return slots[name];
  });
}

export const buildFromDisk = () =>
  renderPage(read('data/parcels.csv'), read('src/template.html'), read('src/styles.css'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const html = buildFromDisk();
    mkdirSync(new URL('docs/', root), { recursive: true });
    writeFileSync(new URL('docs/index.html', root), html);
    console.log(`Built docs/index.html (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);
  } catch (error) {
    console.error(`Build stopped. ${error.message}`);
    process.exit(1);
  }
}
