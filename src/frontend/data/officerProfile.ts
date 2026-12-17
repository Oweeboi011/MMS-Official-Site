import type { Doc } from '../lib/firestoreRest';
import { toClimbDetail } from './climbDetail';

export interface OfficerClimb { id: string; title: string; dates: string; role: string; start: number; kind: string }

const key = (s: unknown) => (typeof s === 'string' ? s.trim().toLowerCase().replace(/\s+/g, ' ') : '');

// Other public MMS climbs this person served on, newest first (matched by name).
export function officerClimbs(name: string, docs: Doc[], exceptId: string, now: Date): OfficerClimb[] {
  const k = key(name);
  return docs
    .flatMap((d) => {
      const c = toClimbDetail(d, now);
      const o = c && !c.cancelled && c.id !== exceptId ? c.officers.find((x) => key(x.name) === k) : undefined;
      return c && o ? [{ id: c.id ?? '', title: c.title, dates: c.dates, role: o.role, start: c.start?.getTime() ?? 0, kind: c.type }] : [];
    })
    .sort((a, b) => b.start - a.start);
}
