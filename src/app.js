// Connects the filter controls to the tiles. The form itself holds the current choices.
import { GROUPS, filterParcels, sortParcels, summarize } from './logic.js';

const $ = (id) => document.getElementById(id);
const records = JSON.parse($('parcel-data').textContent);
const form = $('filters');
const list = $('tiles');
const tiles = new Map([...list.children].map((tile) => [tile.dataset.id, tile]));
let currentOrder = 'largest';

function readForm() {
  const data = new FormData(form);
  return { search: data.get('search'), ...Object.fromEntries(GROUPS.map((g) => [g, data.getAll(g)])) };
}

function addChip(label, remove) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.textContent = label;
  chip.setAttribute('aria-label', `Remove filter: ${label}`);
  chip.addEventListener('click', () => {
    const position = [...$('chips').children].indexOf(chip);
    remove();
    update();
    // Keep keyboard users in place now that this button is gone.
    const left = $('chips').children;
    (left[Math.min(position, left.length - 1)] ?? $('parcels')).focus();
  });
  $('chips').append(chip);
}

function update() {
  const choices = readForm();
  const shown = filterParcels(records, choices);
  const visible = new Set(shown.map((r) => r.id));
  for (const [id, tile] of tiles) tile.hidden = !visible.has(id);

  const order = $('sort').value;
  if (order !== currentOrder) {
    list.append(...sortParcels(records, order).map((r) => tiles.get(r.id)));
    currentOrder = order;
  }

  $('count').textContent = summarize(shown, records.length);
  $('show-results').textContent = shown.length === 1 ? 'Show 1 parcel' : `Show ${shown.length} parcels`;
  $('empty').hidden = shown.length > 0;

  $('chips').replaceChildren();
  const search = choices.search.trim();
  if (search) addChip(`Search: ${search}`, () => { $('search').value = ''; });
  for (const box of form.querySelectorAll('input:checked')) {
    addChip(box.dataset.label, () => { box.checked = false; });
  }
  $('clear').hidden = !$('chips').children.length;
}

function clearAll() {
  $('search').value = '';
  for (const box of form.querySelectorAll('input:checked')) box.checked = false;
  update();
  $('search').focus();
}

form.addEventListener('input', update);
form.addEventListener('submit', (event) => event.preventDefault());
$('sort').addEventListener('change', update);
$('clear').addEventListener('click', clearAll);
$('empty-clear').addEventListener('click', clearAll);
$('show-results').addEventListener('click', () => {
  $('options').open = false;
  $('parcels').focus();
});

// Filters need scripts, so they stay hidden until this point.
for (const el of document.querySelectorAll('.needs-script')) el.hidden = false;
for (const el of document.querySelectorAll('.without-script')) el.hidden = true;
$('options').open = window.matchMedia('(min-width: 64rem)').matches;
update();
