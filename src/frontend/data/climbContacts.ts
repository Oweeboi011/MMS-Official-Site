import { coreName } from './mountains';
import { flatCodec, type Column, type RecordRow } from './records';

// Admin-only contacts per climb (climbContacts/{climbId}): guides, LGU, homestays, transport. Kept so the next
// climb to the same mountain starts from them. Third parties' numbers: never on the public climb doc.
const CONTACT_ROLES = ['Guide', 'Tourism / LGU office', 'Barangay', 'Jump-off / homestay', 'Transport', 'Park / DENR', 'Other'] as const;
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

// "Mt. Pulag via Akiki" -> "pulag": climbs to the same mountain share it.
const mountainOf = (title: string) => coreName(title).split(' ')[0] ?? '';

// Contacts saved on other climbs to the same mountain, each person once.
export function earlierContacts(sheets: ContactSheet[], climbId: string, title: string, mine: RecordRow[]): { from: string; row: RecordRow }[] {
  const key = mountainOf(title);
  if (key.length < 3) return [];
  const seen = new Set(mine.map(keyOf));
  return sheets
    .filter((s) => s.climbId !== climbId && mountainOf(s.title) === key)
    .flatMap((s) => s.rows.map((row) => ({ from: s.title, row })))
    .filter(({ row }) => !seen.has(keyOf(row)) && seen.add(keyOf(row)));
}
