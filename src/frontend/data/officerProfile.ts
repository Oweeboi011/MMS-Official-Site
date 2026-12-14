import type { Doc } from '../lib/firestoreRest';
import { toClimbDetail } from './climbDetail';

export interface OfficerClimb { id: string; title: string; dates: string; role: string; start: number }

const key = (s: unknown) => (typeof s === 'string' ? s.trim().toLowerCase().replace(/\s+/g, ' ') : '');

// Other public MMS climbs this person served on, newest first (matched by name).
export function officerClimbs(name: string, docs: Doc[], exceptId: string, now: Date): OfficerClimb[] {
  const k = key(name);
  return docs
    .flatMap((d) => {
      const c = toClimbDetail(d, now);
      const o = c && !c.cancelled && c.id !== exceptId ? c.officers.find((x) => key(x.name) === k) : undefined;
      return c && o ? [{ id: c.id ?? '', title: c.title, dates: c.dates, role: o.role, start: c.start?.getTime() ?? 0 }] : [];
    })
    .sort((a, b) => b.start - a.start);
}

// Organization posts from the Leadership list, e.g. "Treasurer (2026) · current".
const post = (d: Doc) => [String(d.role), d.term ? `(${String(d.term)})` : '', d.current === true ? '· current' : ''].filter(Boolean).join(' ');
export const clubRoles = (name: string, docs: Doc[]): string[] => docs.filter((d) => key(d.name) === key(name)).map(post);
