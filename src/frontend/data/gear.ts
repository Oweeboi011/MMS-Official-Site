// MMS gear: how many MMS owns and who holds them now. Officers read and edit (firestore.rules gear).
import { csvRows } from '../lib/csv';
import { manilaDay } from '../lib/manila';
import { isOfficer } from './contentRights';
import { flatCodec, rowsFromForm, type Column } from './records';
import { column, type CollectionSpec, type Doc, type FormValues } from './siteSchemas';

export const canSeeGear = isOfficer;
const MAX_GEAR = 999; // rules: gearIsValid
const MAX_HOLDERS = 50;

const holderColumns: Column[] = [
  { key: 'uid', label: 'Held by (account)', kind: 'account', fills: 'name', required: true, blankOk: (row) => row.name === 'Deleted account' },
  { key: 'name', label: 'Name (filled from the account)', required: true, max: 120 },
  { key: 'qty', label: 'How many', required: true, max: 3 },
  { key: 'due', label: 'Due back', kind: 'date' },
  { key: 'note', label: 'Since / note (e.g. after Mt. Pulag climb)', max: 120 },
];

const qtyOf = (v: unknown) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : NaN);
const holderRows = (stored: unknown) => (Array.isArray(stored) ? stored : []) as Record<string, unknown>[];

// Bad qty counts as 0 so a hand-edited doc still lists.
export const heldCount = (d: Doc) => holderRows(d.holders).reduce((t, h) => t + (qtyOf(h.qty) || 0), 0);
const dayLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
export const isOverdue = (due: string, today = manilaDay(new Date())) => Boolean(due) && due < today; // late from the day after
export function dueText(due: string, today?: string): string {
  const at = Date.parse(due);
  if (Number.isNaN(at)) return '';
  return `${isOverdue(due, today) ? 'Overdue, was due' : 'Due'} ${dayLabel.format(at)}`;
}
const dueOf = (h: Record<string, unknown>) => (typeof h.due === 'string' ? h.due : '');
const nextDue = (d: Doc) => holderRows(d.holders).map(dueOf).filter(Boolean).sort()[0] ?? '';
const heldBy = (d: Doc) => holderRows(d.holders).map((h) => `${String(h.name ?? '')} (${String(h.qty ?? '')})`);
const total = (d: Doc) => (typeof d.total === 'number' ? d.total : 0);

const CONDITIONS = { good: 'Good', repair: 'Needs repair', retired: 'Retired' } as const;
const conditionOf = (d: Doc) => CONDITIONS[d.condition as keyof typeof CONDITIONS] ?? '';
const isRetired = (d: Doc) => d.condition === 'retired'; // kept for the record, left out of the totals
const dayOf = (v: unknown) => (v && typeof v === 'object' && 'toDate' in v ? manilaDay((v as { toDate: () => Date }).toDate()) : '');

function check(values: FormValues): string | null {
  const rows = rowsFromForm(values.holders).filter((r) => String(r.name ?? '').trim());
  if (rows.length > MAX_HOLDERS) return `Who has it now: at most ${MAX_HOLDERS} rows.`;
  if (rows.some((r) => Number.isNaN(qtyOf(r.qty)) || qtyOf(r.qty) < 1)) return 'How many: a whole number, 1 or more, on every holder row.';
  const held = rows.reduce((t, r) => t + qtyOf(r.qty), 0);
  const owned = Number(values.total);
  return held > owned ? `Holders have ${held} but the organization owns ${owned}. Raise Total owned or fix the counts.` : null;
}

export const gearSpec: CollectionSpec = {
  id: 'gear', label: 'Gear', newTitle: 'New gear item', titleField: 'name', photoField: 'photo', orderBy: { field: 'name' }, check, findable: true,
  columns: [
    column('Gear', 'name'),
    column('Category', 'category'),
    column('Owned', 'total'),
    { label: 'Out', get: (d) => String(heldCount(d)) },
    { label: 'In storage', get: (d) => String(Math.max(total(d) - heldCount(d), 0)) },
    { label: 'Held by', get: (d) => heldBy(d).join(', ') },
    { label: 'Next due back', get: (d) => dueText(nextDue(d)) },
    { label: 'Condition', get: conditionOf },
    column('Stored at', 'location'),
  ],
  fields: [
    { key: 'name', label: 'Gear', kind: 'text', required: true, max: 120, hint: 'e.g. 4-person tent, rope 50 m, radio.' },
    { key: 'photo', label: 'Photo', kind: 'link', upload: 'photo' },
    { key: 'total', label: 'Total owned', kind: 'int', required: true, range: [0, MAX_GEAR] },
    { key: 'holders', label: 'Who has it now', kind: 'records', columns: holderColumns, codec: flatCodec(holderColumns), hint: 'One row per person holding some. Due back: late ones are flagged from the day after. Remove the row when it is returned to storage. The person sees the gear, how many and the due date on their Profile, not your note.' },
    { key: 'category', label: 'Category', kind: 'text', max: 60, section: 'Details', hint: 'e.g. Tents, Ropes, Radios. Use the same word each time so Find lists them together.' },
    { key: 'location', label: 'Stored at', kind: 'text', max: 120 },
    { key: 'condition', label: 'Condition', kind: 'select', options: Object.keys(CONDITIONS), optionLabels: CONDITIONS, hint: 'Retired: stays on the list, left out of the totals.' },
    { key: 'checkedAt', label: 'Last checked', kind: 'date' },
    { key: 'tags', label: 'Tags or serial numbers', kind: 'longText', max: 500 },
    { key: 'boughtAt', label: 'Bought on', kind: 'date' },
    { key: 'value', label: 'Price each (₱)', kind: 'int', range: [0, 1_000_000] },
    { key: 'notes', label: 'Notes', kind: 'longText', max: 1000 },
  ],
};

export function gearSummary(all: Doc[]) {
  const docs = all.filter((d) => !isRetired(d));
  const owned = docs.reduce((t, d) => t + total(d), 0);
  const out = docs.reduce((t, d) => t + heldCount(d), 0);
  return { items: docs.length, owned, out, inStorage: docs.reduce((t, d) => t + Math.max(total(d) - heldCount(d), 0), 0), repair: docs.filter((d) => d.condition === 'repair').map((d) => String(d.name ?? '')) };
}

export interface MyGear { gear: string; qty: number; due: string } // listMyGear
export interface Held extends MyGear { note: string }
export interface Holder { name: string; pieces: number; items: Held[] }

// Who holds what, person by person, most pieces first: the list to chase returns from.
export function holdersByPerson(docs: Doc[]): Holder[] {
  const by = new Map<string, Holder>();
  for (const d of docs) {
    for (const h of holderRows(d.holders)) {
      const name = String(h.name ?? '').trim();
      const qty = qtyOf(h.qty) || 0;
      if (!name || !qty) continue;
      const key = String(h.uid ?? '') || name.toLowerCase();
      const holder = by.get(key) ?? { name, pieces: 0, items: [] };
      holder.pieces += qty;
      holder.items.push({ gear: String(d.name ?? ''), qty, due: dueOf(h), note: String(h.note ?? '') });
      by.set(key, holder);
    }
  }
  return [...by.values()].sort((a, b) => b.pieces - a.pieces || a.name.localeCompare(b.name));
}

// The same list for these accounts only (a climb's roster).
export const gearHeldBy = (docs: Doc[], uids: string[]) => holdersByPerson(docs.map((d) => ({ ...d, holders: holderRows(d.holders).filter((h) => uids.includes(String(h.uid ?? ''))) })));

// Late returns, longest overdue first.
export const overdueGear = (docs: Doc[], today?: string) => holdersByPerson(docs)
  .flatMap((h) => h.items.filter((i) => isOverdue(i.due, today)).map((i) => ({ ...i, name: h.name })))
  .sort((a, b) => a.due.localeCompare(b.due));

export const GEAR_HISTORY_MAX = 200;
export interface GearEvent { id: string; gear: string; name: string; kind: string; qty: number; due: string; at: number } // gearHistory
export function historyText({ kind, qty, due }: GearEvent): string {
  if (kind === 'took') return [`Took ${qty}`, due && !Number.isNaN(Date.parse(due)) && `due ${dayLabel.format(Date.parse(due))}`].filter(Boolean).join(', ');
  return kind === 'removed' ? `Had ${qty} when the item was deleted` : `Returned ${qty}`;
}
export const matchesHistory = (e: GearEvent, find: string) => `${e.gear} ${e.name}`.toLowerCase().includes(find.trim().toLowerCase());

export const gearCsv = (docs: Doc[]) => csvRows([
  ['Gear', 'Owned', 'Out', 'In storage', 'Held by', 'Next due back', 'Notes', 'Category', 'Stored at', 'Condition', 'Last checked', 'Tags', 'Bought on', 'Price each'],
  ...docs.map((d) => [String(d.name ?? ''), String(total(d)), String(heldCount(d)), String(Math.max(total(d) - heldCount(d), 0)),
    heldBy(d).join('; '), nextDue(d), String(d.notes ?? ''), String(d.category ?? ''), String(d.location ?? ''), conditionOf(d), dayOf(d.checkedAt), String(d.tags ?? ''), dayOf(d.boughtAt), String(d.value ?? '')]),
]);
