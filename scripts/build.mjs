// Builds docs/index.html: one self-contained page with every tile already in it.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, DATA_DATE, LOCATIONS, OWNERS, SIZES, ZONING_GROUPS, loadParcels } from './data.mjs';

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

/** What the filters need to know about a parcel, and nothing more. */
export function toRecord(p) {
  return {
    id: p.id,
    acres: p.acres,
    address: p.address,
    category: p.category,
    size: p.size,
    zoning: p.zoningGroup,
    leased: p.leased ? 'yes' : 'no',
    owner: p.owner,
    location: p.location,
    text: [p.address, p.description, p.lessee !== 'Lessee not listed' && p.lessee].filter(Boolean).join(' '),
  };
}

const FILTERS = [
  { name: 'category', legend: 'Category', options: CATEGORIES },
  { name: 'leased', legend: 'Leased property', options: [{ id: 'yes', label: 'Leased property' }, { id: 'no', label: 'Not leased' }] },
  { name: 'size', legend: 'Size', options: SIZES },
  { name: 'zoning', legend: 'Zoning', options: ZONING_GROUPS },
  { name: 'owner', legend: 'Owner', options: Object.values(OWNERS) },
  { name: 'location', legend: 'Location', options: Object.values(LOCATIONS) },
];

function renderFilters(records) {
  return FILTERS.map(({ name, legend, options }) => `<fieldset>
<legend>${legend}</legend>
${options.map(({ id, label }) => {
    const swatch = name === 'category' ? `<span class="swatch cat-${id}" aria-hidden="true"></span>` : '';
    // "City of Boca Raton" is both an owner and a location, so its chip says which.
    const chip = name === 'owner' || name === 'location' ? `${legend}: ${label}` : label;
    const count = records.filter((r) => r[name] === id).length;
    return `<label class="option"><input type="checkbox" name="${name}" value="${id}" data-label="${escapeHtml(chip)}">${swatch}<span>${escapeHtml(label)} <span class="key-count">${count}</span></span></label>`;
  }).join('\n')}
</fieldset>`).join('\n');
}

/** Joins the two source files into one inline module. */
function bundle(logic, app) {
  return `${logic.replace(/^export /gm, '')}\n${app.replace(/^import .*\n/m, '')}`.trim();
}

export function renderPage(csvText, { template, styles, logic, app }) {
  const parcels = loadParcels(csvText);
  const records = parcels.map(toRecord);
  const total = parcels.reduce((sum, p) => sum + p.acres, 0);
  const slots = {
    STYLES: styles.trim(),
    DATA_DATE,
    COUNT: parcels.length.toLocaleString('en-US'),
    TOTAL_ACRES: total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    KEY: renderKey(parcels),
    FILTERS: renderFilters(records),
    DATA: JSON.stringify(records).replaceAll('<', '\\u003c'),
    SCRIPT: bundle(logic, app),
    TILES: parcels.map(renderTile).join('\n'),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in slots)) throw new Error(`The template uses an unknown slot: ${name}`);
    return slots[name];
  });
}

export const buildFromDisk = () =>
  renderPage(read('data/parcels.csv'), {
    template: read('src/template.html'),
    styles: read('src/styles.css'),
    logic: read('src/logic.js'),
    app: read('src/app.js'),
  });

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
