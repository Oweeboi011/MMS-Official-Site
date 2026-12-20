import { mountainKey } from './mountains';
import { csvRows } from '../lib/csv';
import { flatCodec, type Column, type RecordRow } from './records';

// Contacts per climb (climbContacts/{climbId}; admins write, MMS members read): officers, guides, LGU, homestays, transport. Kept so the next
// climb to the same mountain starts from them. Third parties' numbers: never on the public climb doc.
export const CONTACT_ROLES = ['Climb officer', 'Guide', 'Tourism / LGU office', 'Barangay', 'Jump-off / homestay', 'Transport', 'Park / DENR', 'Other'] as const;
export const contactColumns: Column[] = [
  { key: 'role', label: 'Role', kind: 'select', required: true, options: CONTACT_ROLES },
  { key: 'name', label: 'Name', required: true, max: 120 },
  { key: 'mobile', label: 'Mobile', max: 40 },
  { key: 'notes', label: 'Notes (rate, schedule, tips)', max: 300 },
];
export const contactCodec = flatCodec(contactColumns);

export interface ContactSheet { climbId: string; title: string; rows: RecordRow[] }
export const toSheet = (climbId: string, d: Record<string, unknown>): ContactSheet =>
  ({ climbId, title: typeof d.title === 'string' ? d.title : '', rows: contactCodec.decode(d.contacts) });

const keyOf = (r: RecordRow) => `${String(r.name).trim().toLowerCase()}|${String(r.mobile).replace(/\D/g, '')}`;

// Contacts saved on other climbs to the same mountain, each person once.
export function earlierContacts(sheets: ContactSheet[], climbId: string, title: string, mine: RecordRow[]): { from: string; row: RecordRow }[] {
  const key = mountainKey(title);
  if (key.length < 3) return [];
  const seen = new Set(mine.map(keyOf));
  return sheets
    .filter((s) => s.climbId !== climbId && mountainKey(s.title) === key)
    .flatMap((s) => s.rows.map((row) => ({ from: s.title, row })))
    .filter(({ row }) => !seen.has(keyOf(row)) && seen.add(keyOf(row)));
}

// Contacts page: every saved contact once (same name and number), with the climbs that listed them.
export interface ContactEntry { role: string; name: string; mobile: string; notes: string; climbs: { climbId: string; title: string }[] }
export function contactDirectory(sheets: ContactSheet[]): ContactEntry[] {
  const byKey = new Map<string, ContactEntry>();
  for (const s of sheets) {
    for (const r of s.rows) {
      const key = keyOf(r);
      const hit = byKey.get(key);
      const climb = { climbId: s.climbId, title: s.title || s.climbId };
      if (hit) {
        hit.climbs.push(climb);
        hit.notes ||= String(r.notes ?? '');
        continue;
      }
      byKey.set(key, { role: String(r.role ?? ''), name: String(r.name ?? ''), mobile: String(r.mobile ?? ''), notes: String(r.notes ?? ''), climbs: [climb] });
    }
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function filterContacts(rows: ContactEntry[], text: string, role: string): ContactEntry[] {
  const q = text.trim().toLowerCase();
  return rows.filter((c) => (!role || c.role === role) &&
    (!q || [c.name, c.mobile, c.notes, ...c.climbs.map((x) => x.title)].some((v) => v.toLowerCase().includes(q))));
}

export const contactsCsv = (rows: ContactEntry[]): string =>
  csvRows([['Role', 'Name', 'Mobile', 'Notes', 'Climbs'], ...rows.map((c) => [c.role, c.name, c.mobile, c.notes, c.climbs.map((x) => x.title).join('; ')])]);
