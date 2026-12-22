// Filter, search and sort rules. Pure functions: no page access here.

export const GROUPS = ['category', 'size', 'zoning', 'leased', 'owner', 'location'];

// What people type, and how the records abbreviate it.
const ABBREVIATIONS = {
  street: 'st', avenue: 'ave', road: 'rd', boulevard: 'blvd', highway: 'hwy', drive: 'dr',
  trail: 'trl', lane: 'ln', court: 'ct', circle: 'cir', saint: 'st', north: 'n', south: 's',
  east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw',
};

/** Lowercase words, ignoring punctuation: "Children's K/A" becomes ["childrens", "k", "a"]. */
export function words(text) {
  return text.toLowerCase().replace(/['’]/g, '').match(/[a-z0-9]+/g) ?? [];
}

/** True if every typed word starts a word in the record, or the query is part of its parcel number. */
export function matchesSearch(record, query) {
  const typed = query.trim();
  if (!typed) return true;
  const digits = typed.replaceAll('-', '');
  if (/^\d+$/.test(digits) && (digits.length >= 6 || typed.includes('-'))) {
    if (record.id.includes(typed) || record.id.replaceAll('-', '').includes(digits)) return true;
  }
  const wanted = words(typed);
  const have = words(record.text);
  return wanted.length > 0 && wanted.every((w) =>
    have.some((h) => h.startsWith(w) || h === ABBREVIATIONS[w]));
}

/** Choices within a group widen the results; separate groups and the search narrow them. */
export function filterParcels(records, { search = '', ...chosen }) {
  return records.filter((r) =>
    GROUPS.every((g) => !chosen[g]?.length || chosen[g].includes(r[g])) && matchesSearch(r, search));
}

/** "Near NW 2nd Ave" and "271 NW 2nd Ave" both sort under "2nd Ave". */
function streetKey(address) {
  const [, number, direction, street] =
    address.match(/^(?:Near )?(?:(\d+) )?(?:(NE|NW|SE|SW|N|S|E|W) )?(.*)$/);
  return [street, direction ?? '', number ?? ''];
}

const compareText = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const byId = (a, b) => compareText(a.id, b.id);

function byStreet(a, b) {
  const [x, y] = [streetKey(a.address), streetKey(b.address)];
  return compareText(x[0], y[0]) || compareText(x[1], y[1]) || compareText(x[2], y[2]) || byId(a, b);
}

const SORTS = {
  largest: (a, b) => b.acres - a.acres || byId(a, b),
  smallest: (a, b) => a.acres - b.acres || byId(a, b),
  street: byStreet,
};

/** Returns a sorted copy. */
export function sortParcels(records, order) {
  return [...records].sort(SORTS[order] ?? SORTS.largest);
}

export function summarize(shown, total) {
  const acres = shown.reduce((sum, r) => sum + r.acres, 0)
    .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `Showing ${shown.length} of ${total} parcels, ${acres} acres`;
}
