// TCom trainee tracker (owner 2026-12-04): everyone on a BMCM session's Trainees list this year, which sessions they
// attended (TCom ticks), and ready for oath taking = every required session attended (or TCom says so).
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId } from './eventRsvp';

export interface Attendance { id: string; eventId: string; uid: string; name: string; attended: boolean }
export interface TraineeRecord { key: string; oathEventId: string; ready: boolean } // TCom's override and oath pick
export interface TraineeRow {
  key: string; // the account, or the name for people without one
  name: string;
  uid: string;
  attended: string[]; // event ids
  entries: Record<string, string>; // event id → its participant entry id (for the attendance tick)
  missing: CalendarEvent[]; // required sessions not attended
  ready: boolean;
  overridden: boolean;
  oathEventId: string;
}

// The account, or the name for people without one (a document id: letters, digits and dashes only).
export const personKey = (a: { uid: string; name: string }) => a.uid || `n-${a.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120)}`;

export const yearSessions = (events: CalendarEvent[], year: string) =>
  events.filter((e) => e.course === 'bmcm' && !e.removed && !e.climbId && e.start.startsWith(year)) // year '': all.sort((a, b) => a.start.localeCompare(b.start));

export function trainees(sessions: CalendarEvent[], rows: Attendance[], records: TraineeRecord[]): TraineeRow[] {
  const ids = new Set(sessions.map(eventId));
  const required = sessions.filter((s) => s.required);
  const people = new Map<string, TraineeRow>();
  for (const r of rows.filter((a) => ids.has(a.eventId))) {
    const key = personKey(r);
    const row = people.get(key) ?? { key, name: r.name, uid: r.uid, attended: [], entries: {}, missing: [], ready: false, overridden: false, oathEventId: '' };
    row.entries[r.eventId] = r.id;
    if (r.attended) row.attended.push(r.eventId);
    people.set(key, row);
  }
  return [...people.values()].map((row) => {
    const missing = required.filter((s) => !row.attended.includes(eventId(s)));
    const rec = records.find((x) => x.key === row.key);
    return { ...row, missing, ready: (required.length > 0 && missing.length === 0) || Boolean(rec?.ready), overridden: Boolean(rec?.ready) && missing.length > 0, oathEventId: rec?.oathEventId ?? '' };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
