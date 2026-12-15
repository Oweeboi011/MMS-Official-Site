// TCom trainee tracker (owner 2026-12-04): everyone on a BMCM session's Trainees list this year, which sessions they
// attended (TCom ticks), and ready for oath taking = every required session attended (or TCom says so).
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId } from './eventRsvp';

export interface Attendance { id: string; eventId: string; uid: string; name: string; attended: boolean }
export interface TraineeRecord { key: string; oathEventId: string; ready: boolean; oathTaken: boolean } // TCom's override, oath pick, oath done
// complete: ready (earned or marked); behind: missed a required session already held; on-track: only future ones left.
export type TraineeStatus = 'complete' | 'behind' | 'on-track';
export type TraineeFilter = 'all' | TraineeStatus;
export const filterTrainees = (rows: TraineeRow[], f: TraineeFilter) => (f === 'all' ? rows : rows.filter((r) => r.status === f));

export interface TraineeRow {
  key: string; // the account, or the name for people without one
  name: string;
  uid: string;
  attended: string[]; // event ids
  entries: Record<string, string>; // event id → its participant entry id (for the attendance tick)
  missing: CalendarEvent[]; // required sessions not attended
  missed: CalendarEvent[]; // of those, already held: the warning
  status: TraineeStatus;
  ready: boolean;
  overridden: boolean; // ready only because TCom marked it
  marked: boolean; // TCom's stored Mark ready
  oathEventId: string;
  oathTaken: boolean;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
// The account, or the name for people without one (a document id: letters, digits and dashes; accents dropped, so
// "José" and "Jose" are one person; a name with no Latin letters keys by a hash of itself).
export function personKey(a: { uid: string; name: string }): string {
  if (a.uid) return a.uid;
  const name = a.name.trim().toLowerCase().replace(/\s+/g, ' ');
  const slug = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
  return `n-${slug || hash(name)}`;
}

// BMCM calendar sessions plus training climbs (kind Training); year '': all.
const isSession = (e: CalendarEvent) => (e.climbId ? e.kind === 'Training' : e.course === 'bmcm') && !e.removed;
export const yearSessions = (events: CalendarEvent[], year: string) =>
  events.filter((e) => isSession(e) && e.start.startsWith(year)).sort((a, b) => a.start.localeCompare(b.start));

const statusOf = (ready: boolean, missed: number): TraineeStatus => {
  if (ready) return 'complete';
  return missed ? 'behind' : 'on-track';
};

// today: YYYY-MM-DD; a session held before it and not attended counts as missed.
export function trainees(sessions: CalendarEvent[], rows: Attendance[], records: TraineeRecord[], today = new Date().toISOString().slice(0, 10)): TraineeRow[] {
  const ids = new Set(sessions.map(eventId));
  const required = sessions.filter((s) => s.required);
  const people = new Map<string, TraineeRow>();
  for (const r of rows.filter((a) => ids.has(a.eventId))) {
    const key = personKey(r);
    const row = people.get(key) ?? { key, name: r.name, uid: r.uid, attended: [], entries: {}, missing: [], missed: [], status: 'on-track' as TraineeStatus, ready: false, overridden: false, marked: false, oathEventId: '', oathTaken: false };
    row.entries[r.eventId] = r.id;
    if (r.attended) row.attended.push(r.eventId);
    people.set(key, row);
  }
  return [...people.values()].map((row) => {
    const missing = required.filter((s) => !row.attended.includes(eventId(s)));
    const rec = records.find((x) => x.key === row.key);
    const earned = required.length > 0 && missing.length === 0; // no required sessions yet: only TCom can mark ready
    const marked = Boolean(rec?.ready);
    const missed = missing.filter((s) => (s.end || s.start) < today);
    const ready = earned || marked;
    return { ...row, missing, missed, status: statusOf(ready, missed.length), ready, overridden: marked && !earned, marked, oathEventId: rec?.oathEventId ?? '', oathTaken: ready && rec?.oathTaken === true };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
