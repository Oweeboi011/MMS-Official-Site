// Probationary members on the way to full membership (owner 2026-12-22): ready for an induction hike, inducted (where
// and when), then the oath. Stored as trainee records (any batch year), keyed by account or name like the tracker.
import type { CalendarEvent } from '../lib/monthGrid';
import { personKey, type TraineeRow } from './traineeTracker';

export interface InductionRecord {
  year: string; key: string; name: string; ready: boolean;
  inducted: boolean; inductedAt: string; oathEventId: string; oathTaken: boolean;
}
export type InductionStep = 'induction' | 'oath' | 'done';

export const stepOf = (r: InductionRecord): InductionStep => {
  if (r.oathTaken) return 'done';
  return r.inducted ? 'oath' : 'induction';
};
export const STEP_LABEL: Record<InductionStep, string> = { induction: 'Ready for induction hike', oath: 'Inducted · ready for oath taking', done: 'Oath taken' };

// Who still has a step to take, oldest batch first; finished ones last.
export const inductionList = (records: InductionRecord[]) =>
  records.filter((r) => r.ready).sort((a, b) => Number(stepOf(a) === 'done') - Number(stepOf(b) === 'done') || a.year.localeCompare(b.year) || a.name.localeCompare(b.name));

// Graduated by attendance, so nothing is stored yet: listed too, and saved on the first tick.
export const withGraduates = (records: InductionRecord[], rows: TraineeRow[], year: string): InductionRecord[] => {
  const listed = new Set(records.map((r) => `${r.year}__${r.key}`));
  return [...records, ...rows.filter((r) => r.ready && !listed.has(`${year}__${r.key}`)).map(({ key, name, inducted, inductedAt, oathEventId, oathTaken }) => (
    { year, key, name, ready: true, inducted, inductedAt, oathEventId, oathTaken }))];
};

export const stepCounts = (rows: InductionRecord[]) => ({
  induction: rows.filter((r) => stepOf(r) === 'induction').length,
  oath: rows.filter((r) => stepOf(r) === 'oath').length,
});

// A person added by hand: by account when picked, else by name.
export const newInduction = (name: string, year: string, uid = ''): InductionRecord => ({
  year, key: personKey({ uid, name }), name: name.trim(), ready: true, inducted: false, inductedAt: '', oathEventId: '', oathTaken: false,
});

// Oath events to pick: coming oath takings, inductions or anniversaries (oaths are taken at the anniversary or Christmas party).
const OATH = /oath|induct|anniversary|christmas/i;
export const oathEvents = (events: CalendarEvent[], today: string) =>
  events.filter((e) => !e.removed && !e.climbId && (e.end || e.start) >= today && OATH.test(e.title)).sort((a, b) => a.start.localeCompare(b.start));

export const validYear = (y: string) => /^20\d{2}$/.test(y);
