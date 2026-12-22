import { mountainKey } from './mountains';
import { csvRows } from '../lib/csv';
import { flatCodec, type Column, type RecordRow } from './records';

// Contacts per climb (climbContacts/{climbId}; admins write, MMS members read): officers, guides, LGU, homestays, transport. Kept so the next
// climb to the same mountain starts from them. Third parties' numbers: never on the public climb doc.
export const CONTACT_ROLES = ['Climb officer', 'Guide', 'Porter', 'Tourism / LGU office', 'Barangay', 'Jump-off / homestay', 'Transport', 'Park / DENR', 'Other'] as const;
// climbContacts/directory: contacts kept on the Contacts page itself, not tied to one climb.
export const DIRECTORY_ID = 'directory';
export const DIRECTORY_MAX = 300;
export const contactColumns: Column[] = [
  { key: 'role', label: 'Role', kind: 'select', required: true, options: CONTACT_ROLES },
  { key: 'name', label: 'Name', required: true, max: 120 },
  { key: 'mobile', label: 'Mobile or link', max: 200 },
  { key: 'place', label: 'Mountain / place', max: 120 },
  { key: 'notes', label: 'Notes (rate, schedule, tips)', max: 300 },
];
export const contactCodec = flatCodec(contactColumns);

export interface ContactSheet { climbId: string; title: string; rows: RecordRow[] }
export const toSheet = (climbId: string, d: Record<string, unknown>): ContactSheet =>
  ({ climbId, title: typeof d.title === 'string' ? d.title : '', rows: contactCodec.decode(d.contacts) });

export const keyOf = (r: RecordRow) => `${String(r.name).trim().toLowerCase()}|${String(r.mobile).replace(/\D/g, '')}`;

// Contacts saved on other climbs to the same mountain, or on the Contacts page for it, each person once.
export function earlierContacts(sheets: ContactSheet[], climbId: string, title: string, mine: RecordRow[]): { from: string; row: RecordRow }[] {
  const key = mountainKey(title);
  if (key.length < 3) return [];
  const seen = new Set(mine.map(keyOf));
  const fromSheet = (s: ContactSheet) => s.climbId === DIRECTORY_ID
    ? s.rows.filter((row) => mountainKey(String(row.place ?? '')) === key).map((row) => ({ from: 'Contacts page', row }))
    : s.rows.map((row) => ({ from: s.title, row }));
  return sheets
    .filter((s) => s.climbId !== climbId && (s.climbId === DIRECTORY_ID || mountainKey(s.title) === key))
    .flatMap(fromSheet)
    .filter(({ row }) => !seen.has(keyOf(row)) && seen.add(keyOf(row)));
}

// Contacts page: every saved contact once (same name and number), with the climbs that listed them.
export interface ContactEntry { key: string; role: string; name: string; mobile: string; place: string; notes: string; climbs: { climbId: string; title: string }[] }
const text = (v: unknown) => String(v ?? '');
const toEntry = (s: ContactSheet, r: RecordRow): ContactEntry => ({
  key: keyOf(r), role: text(r.role), name: text(r.name), mobile: text(r.mobile), place: text(r.place), notes: text(r.notes),
  climbs: s.climbId === DIRECTORY_ID ? [] : [{ climbId: s.climbId, title: s.title || s.climbId }],
});
export function contactDirectory(sheets: ContactSheet[]): ContactEntry[] {
  const byKey = new Map<string, ContactEntry>();
  for (const s of sheets) {
    for (const r of s.rows) {
      const key = keyOf(r);
      const hit = byKey.get(key);
      const entry = toEntry(s, r);
      if (!hit) { byKey.set(key, entry); continue; }
      hit.climbs.push(...entry.climbs);
      hit.notes ||= entry.notes;
      hit.place ||= entry.place;
    }
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function filterContacts(rows: ContactEntry[], text: string, role: string): ContactEntry[] {
  const q = text.trim().toLowerCase();
  return rows.filter((c) => (!role || c.role === role) &&
    (!q || [c.name, c.mobile, c.place, c.notes, ...c.climbs.map((x) => x.title)].some((v) => v.toLowerCase().includes(q))));
}

export const contactsCsv = (rows: ContactEntry[]): string =>
  csvRows([['Role', 'Name', 'Mobile', 'Mountain / place', 'Notes', 'Climbs'], ...rows.map((c) => [c.role, c.name, c.mobile, c.place, c.notes, c.climbs.map((x) => x.title).join('; ')])]);

// "https://www.facebook.com/kerbill.jacinto" → "facebook.com/kerbill.jacinto".
export function linkLabel(url: string): string {
  let out = url.replace(/^https:\/\/(www\.)?/, '');
  while (out.endsWith('/') || out.endsWith('#')) out = out.slice(0, -1);
  return out;
}

export type ContactFields = Pick<ContactEntry, 'role' | 'name' | 'mobile' | 'place' | 'notes'>;
// The sheets that hold this contact (same name and number), with the change applied: edited fields, or removed (null).
export function changeContact(sheets: ContactSheet[], key: string, next: ContactFields | null): ContactSheet[] {
  return sheets.filter((s) => s.rows.some((r) => keyOf(r) === key)).map((s) => ({
    ...s,
    rows: next ? s.rows.map((r) => (keyOf(r) === key ? { ...r, ...next } : r)) : s.rows.filter((r) => keyOf(r) !== key),
  }));
}

// One section per role, in CONTACT_ROLES order (an unknown role goes under Other); empty roles left out.
export function groupByRole(rows: ContactEntry[]): { role: string; items: ContactEntry[] }[] {
  const known = new Set<string>(CONTACT_ROLES);
  const roleOf = (c: ContactEntry) => (known.has(c.role) ? c.role : 'Other');
  return CONTACT_ROLES.map((role) => ({ role: String(role), items: rows.filter((c) => roleOf(c) === role) })).filter((g) => g.items.length);
}
