import type { Doc } from './firestoreRest';
import { manilaDay } from './manila';

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'event';

// "mt-pulag-2026": always holds a dash, which a Firestore id never does.
export const isAddress = (s: string) => s.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(s);

const dayOf = (v: unknown) => (v instanceof Date ? manilaDay(v) : String(v ?? '').slice(0, 10));

// Climb id → readable address: title and year. The first of two same-named climbs in a year keeps it; the next adds
// its date. Drafts and undated climbs have none and stay at their id.
export function climbAddresses(climbs: Doc[]): Map<string, string> {
  const rows = climbs.map((c) => ({ id: String(c.id), title: String(c.title ?? ''), day: dayOf(c.startDate), draft: c.status === 'draft' }))
    .filter((c) => c.title && !c.draft && /^\d{4}-\d{2}-\d{2}$/.test(c.day))
    .sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  const taken = new Set<string>();
  const found = new Map<string, string>();
  for (const { id, title, day } of rows) {
    const name = slug(title).replace(/-$/, ''); // a long title can be cut at a dash
    const address = [/\b20\d\d\b/.test(title) ? name : `${name}-${day.slice(0, 4)}`, `${name}-${day}`].find((a) => !taken.has(a));
    if (!address) continue;
    taken.add(address);
    found.set(id, address);
  }
  return found;
}

export const climbIdAt = (addresses: Map<string, string>, address: string) => [...addresses].find(([, a]) => a === address)?.[0];
