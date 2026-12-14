// MMS gear: how many MMS owns and who holds them now. Officers read and edit (firestore.rules gear).
import { isOfficer } from './contentRights';
import { flatCodec, rowsFromForm, type Column } from './records';
import { column, type CollectionSpec, type Doc, type FormValues } from './siteSchemas';

export const canSeeGear = isOfficer;
const MAX_GEAR = 999; // rules: gearIsValid
const MAX_HOLDERS = 50;

const holderColumns: Column[] = [
  { key: 'uid', label: 'Held by (account)', kind: 'account', fills: 'name', required: true },
  { key: 'name', label: 'Name (filled from the account)', required: true, max: 120 },
  { key: 'qty', label: 'How many', required: true, max: 3 },
  { key: 'note', label: 'Since / note (e.g. after Mt. Pulag climb)', max: 120 },
];

const qtyOf = (v: unknown) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : NaN);
const holderRows = (stored: unknown) => (Array.isArray(stored) ? stored : []) as Record<string, unknown>[];

// Bad qty counts as 0 so a hand-edited doc still lists.
export const heldCount = (d: Doc) => holderRows(d.holders).reduce((t, h) => t + (qtyOf(h.qty) || 0), 0);
const total = (d: Doc) => (typeof d.total === 'number' ? d.total : 0);

function check(values: FormValues): string | null {
  const rows = rowsFromForm(values.holders).filter((r) => String(r.name ?? '').trim());
  if (rows.length > MAX_HOLDERS) return `Who has it now: at most ${MAX_HOLDERS} rows.`;
  if (rows.some((r) => Number.isNaN(qtyOf(r.qty)) || qtyOf(r.qty) < 1)) return 'How many: a whole number, 1 or more, on every holder row.';
  const held = rows.reduce((t, r) => t + qtyOf(r.qty), 0);
  const owned = Number(values.total);
  return held > owned ? `Holders have ${held} but the organization owns ${owned}. Raise Total owned or fix the counts.` : null;
}

export const gearSpec: CollectionSpec = {
  id: 'gear', label: 'Gear', titleField: 'name', orderBy: { field: 'name' }, check,
  columns: [
    column('Gear', 'name'),
    column('Owned', 'total'),
    { label: 'Out', get: (d) => String(heldCount(d)) },
    { label: 'In storage', get: (d) => String(Math.max(total(d) - heldCount(d), 0)) },
    { label: 'Held by', get: (d) => holderRows(d.holders).map((h) => `${String(h.name ?? '')} (${String(h.qty ?? '')})`).join(', ') },
  ],
  fields: [
    { key: 'name', label: 'Gear', kind: 'text', required: true, max: 120, hint: 'e.g. 4-person tent, rope 50 m, radio.' },
    { key: 'total', label: 'Total owned', kind: 'int', required: true, range: [0, MAX_GEAR] },
    { key: 'holders', label: 'Who has it now', kind: 'records', columns: holderColumns, codec: flatCodec(holderColumns), hint: 'One row per person holding some. Remove the row when it is returned to storage.' },
    { key: 'notes', label: 'Notes (condition, where stored)', kind: 'longText', max: 1000 },
  ],
};
