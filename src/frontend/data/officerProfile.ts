import type { Doc } from '../lib/firestoreRest';
import { toClimbDetail } from './climbDetail';

export interface OfficerClimb { id: string; title: string; dates: string; role: string; start: number; kind: string }

const key = (s: unknown) => (typeof s === 'string' ? s.trim().toLowerCase().replace(/\s+/g, ' ') : '');

// "Nov 20–22" → "Nov 20–22, 2026": a history list spans years.
const withYear = (dates: string, start?: Date) => (start && dates && !/\d{4}/.test(dates) ? `${dates}, ${start.getFullYear()}` : dates);

// Other public MMS climbs this person served on, newest first (by linked account, else by name).
export function officerClimbs(name: string, docs: Doc[], exceptId: string, now: Date, uid = ''): OfficerClimb[] {
  const k = key(name);
  const mine = (x: { name: string; uid: string }) => (uid && x.uid ? x.uid === uid : key(x.name) === k);
  return docs
    .flatMap((d) => {
      const c = toClimbDetail(d, now);
      const o = c && !c.cancelled && c.id !== exceptId ? c.officers.find(mine) : undefined;
      return c && o ? [{ id: c.id ?? '', title: c.title, dates: withYear(c.dates, c.start), role: o.role, start: c.start?.getTime() ?? 0, kind: c.type }] : [];
    })
    .sort((a, b) => b.start - a.start);
}
