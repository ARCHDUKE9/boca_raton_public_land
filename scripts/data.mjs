// Reads the parcel CSV, checks it, and turns each row into a clean record.
// Every rule about the data lives here. Problems stop the build with a message.

export const DATA_DATE = 'July 24, 2026';

export const CATEGORIES = [
  { id: 'general', label: 'General city-owned', descriptions: ['MUNICIPALLY OWNED'] },
  { id: 'parks', label: 'Parks & preservation', descriptions: ['PARK', 'PRESERVATION'] },
  { id: 'row', label: 'Right-of-way', descriptions: ['RIGHT-OF-WAY'] },
  { id: 'leased', label: 'Leased & care facilities', descriptions: ['LEASEHOLD INTEREST', 'RETIREMENT'] },
  { id: 'commercial', label: 'Commercial & industrial', descriptions: ['COMMERCIAL', 'INDUSTRIAL'] },
  { id: 'utility', label: 'Utility', descriptions: ['UTILITY'] },
  { id: 'water', label: 'Water / submerged', descriptions: ['SUBMERGED'] },
  { id: 'golf', label: 'Golf course', descriptions: ['GOLF COURSE'] },
  { id: 'cemetery', label: 'Cemetery', descriptions: ['PLOTS', 'PLOTS; LAWN CRYPTS; MAUSOLEUMS; NICHES'] },
];

// Each band includes its lower bound and excludes its upper bound.
export const SIZES = [
  { id: 'xs', label: 'Under ¼ acre', below: 0.25 },
  { id: 's', label: '¼ to 1 acre', below: 1 },
  { id: 'm', label: '1 to 5 acres', below: 5 },
  { id: 'l', label: '5 to 25 acres', below: 25 },
  { id: 'xl', label: '25 acres or more', below: Infinity },
];
export const sizeBand = (acres) => SIZES.find((s) => acres < s.below)?.id;

export const ZONING_GROUPS = [
  { id: 'residential', label: 'Residential' },
  { id: 'public', label: 'Public, recreation & institutional' },
  { id: 'downtown', label: 'Downtown' },
  { id: 'business', label: 'Business' },
  { id: 'industrial', label: 'Industrial' },
  { id: 'agricultural', label: 'Agricultural' },
];

export const OWNERS = {
  'CITY OF BOCA RATON': { id: 'city', label: 'City of Boca Raton' },
  'BOCA RATON CRA': { id: 'cra', label: 'Boca Raton CRA' },
};

export const LOCATIONS = {
  'BOCA RATON': { id: 'city', label: 'City of Boca Raton' },
  'COUNTY OF PALM BEACH': { id: 'county', label: 'Unincorporated Palm Beach County' },
};

const REQUIRED = ['pcn_formatted', 'address', 'property_use', 'acres', 'municipality',
  'owner', 'legal1', 'pao_url', 'zoning', 'description', 'property use code'];
const COLUMNS = [...REQUIRED, 'lessee'];

/** Splits CSV text into rows of cells, honoring quoted commas, quotes and line breaks. */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const endCell = () => { row.push(cell); cell = ''; };
  const endRow = () => {
    endCell();
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') endCell();
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  if (quoted) throw new Error('The CSV has a quotation mark that is never closed.');
  if (cell !== '' || row.length) endRow();
  return rows;
}

const KEEP_UPPER = new Set(['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW', 'CRA', 'GA']);
const KEEP_LOWER = new Set(['of', 'by', 'the']);

/** "71 N FEDERAL HWY" becomes "71 N Federal Hwy". Changes letter case only. */
export function titleCase(text) {
  return text.split(' ').map((word, i) => {
    if (KEEP_UPPER.has(word)) return word;
    const lower = word.toLowerCase();
    if (i > 0 && KEEP_LOWER.has(lower)) return lower;
    return lower.replace(/^[a-z]/, (c) => c.toUpperCase());
  }).join(' ');
}

/** Drops the "LESSEE" marker and any mailing fragment after it ("- TAX DEPT C/O"). */
export function cleanLessee(raw) {
  return titleCase(raw.replace(/\s+LESSEE\b.*$/, ''));
}

/** The residential / downtown / ... group for a zoning value, or null if unrecognized. */
export function zoningGroup(zoning) {
  if (/AGRICULTURAL/.test(zoning)) return 'agricultural';
  if (/RESIDENTIAL/.test(zoning)) return 'residential';
  if (/DOWNTOWN/.test(zoning)) return 'downtown';
  if (/INDUSTRIAL/.test(zoning)) return 'industrial';
  if (/BUSINESS/.test(zoning)) return 'business';
  if (/^(PL|REC|IPF|PO) - /.test(zoning)) return 'public';
  return null;
}

function normalize(raw, line, problems) {
  const id = raw.pcn_formatted;
  const bad = (message) => problems.push(`Line ${line} (${id || 'no parcel number'}): ${message}`);

  for (const key of REQUIRED) if (!raw[key]) bad(`"${key}" is empty.`);
  if (id && !/^\d\d(-\d\d){3}-\d\d-\d{3}-\d{4}$/.test(id)) bad('the parcel number is not in the expected format.');

  const url = `https://pbcpao.gov/Property/Details?parcelId=${id.replaceAll('-', '')}`;
  if (raw.pao_url !== url) bad(`the link does not match the parcel number: ${raw.pao_url}`);

  const acres = Number(raw.acres);
  if (!(acres > 0)) bad(`acres is not a positive number: "${raw.acres}"`);

  const category = CATEGORIES.find((c) => c.descriptions.includes(raw.description));
  if (!category) bad(`unrecognized description: "${raw.description}"`);
  const zoning = zoningGroup(raw.zoning);
  if (!zoning) bad(`unrecognized zoning: "${raw.zoning}"`);
  const owner = OWNERS[raw.owner];
  if (!owner) bad(`unrecognized owner: "${raw.owner}"`);
  const location = LOCATIONS[raw.municipality];
  if (!location) bad(`unrecognized municipality: "${raw.municipality}"`);

  const leased = Boolean(raw.lessee) || raw.description === 'LEASEHOLD INTEREST';
  const kind = raw.description.charAt(0) + raw.description.slice(1).toLowerCase();
  return {
    id,
    url,
    acres,
    size: sizeBand(acres),
    address: titleCase(raw.address),
    category: category?.id,
    description: `${kind} – ${raw.legal1}`,
    leased,
    lessee: leased ? (cleanLessee(raw.lessee) || 'Lessee not listed') : null,
    zoning: raw.zoning.replace(/ \(\d\d-[^)]*\)$/, ''),
    zoningGroup: zoning,
    owner: owner?.id,
    ownerLabel: owner?.label,
    location: location?.id,
    locationLabel: location?.label,
    use: raw['property use code'],
  };
}

/** CSV text to records, largest parcel first. Throws one error listing every problem. */
export function loadParcels(csvText) {
  const [header, ...rows] = parseCsv(csvText);
  if (!header) throw new Error('The CSV is empty.');
  const missing = COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`The CSV is missing these columns: ${missing.join(', ')}`);
  if (!rows.length) throw new Error('The CSV has no parcels.');

  const problems = [];
  const seen = new Set();
  const parcels = rows.map((cells, i) => {
    const line = i + 2;
    if (cells.length !== header.length) {
      problems.push(`Line ${line}: expected ${header.length} columns, found ${cells.length}.`);
      return null;
    }
    const raw = Object.fromEntries(header.map((h, j) => [h, cells[j].trim()]));
    if (seen.has(raw.pcn_formatted)) problems.push(`Line ${line}: parcel ${raw.pcn_formatted} appears more than once.`);
    seen.add(raw.pcn_formatted);
    return normalize(raw, line, problems);
  });
  if (problems.length) throw new Error(`The CSV has ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  return parcels.sort((a, b) => b.acres - a.acres || a.id.localeCompare(b.id));
}
