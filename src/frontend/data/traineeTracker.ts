// TCom trainee tracker (owner 2026-12-04): everyone on a BMCM session's Trainees list this year, which sessions they
// attended (TCom ticks), and ready for oath taking = every required session attended (or TCom says so).
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId } from './eventRsvp';

export interface Attendance { id: string; eventId: string; uid: string; name: string; attended: boolean }
// TCom's override, oath pick, oath done; inducted (where and when) sits between graduating and the oath.
export interface TraineeRecord { key: string; oathEventId: string; ready: boolean; oathTaken: boolean; inducted?: boolean; inductedAt?: string }
// complete: ready (earned or marked); behind: missed a required session already held; on-track: only future ones left.
type TraineeStatus = 'complete' | 'behind' | 'on-track';
export type TraineeFilter = 'all' | 'owing' | TraineeStatus;
export function filterTrainees(rows: TraineeRow[], f: TraineeFilter) {
  if (f === 'all') return rows;
  return rows.filter((r) => (f === 'owing' ? r.balance > 0 : r.status === f));
}
// Unpaid on one Training record (the BMCM batch or a training climb), verified payments less refunds.
export interface Due { uid: string; recordId: string; record: string; amount: number; tba?: boolean; waitlisted?: boolean }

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
  inducted: boolean;
  inductedAt: string;
  balance: number; // still owed across the batch's Training records; 0 until withDues
  dues: Due[];
  balanceText: string; // for the CSV: an unknown balance never reads as 0 (paid up)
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
    const row = people.get(key) ?? { key, name: r.name, uid: r.uid, attended: [], entries: {}, missing: [], missed: [], status: 'on-track' as TraineeStatus, ready: false, overridden: false, marked: false, oathEventId: '', oathTaken: false, inducted: false, inductedAt: '', balance: 0, dues: [], balanceText: '' };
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
    return { ...row, missing, missed, status: statusOf(ready, missed.length), ready, overridden: marked && !earned, marked, oathEventId: rec?.oathEventId ?? '', oathTaken: ready && rec?.oathTaken === true, inducted: rec?.inducted === true, inductedAt: rec?.inductedAt ?? '' };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// The Training records behind a batch's sessions: training climbs and the record a calendar session links to.
export const recordIds = (sessions: CalendarEvent[]) => [...new Set(sessions.map((s) => s.climbId || s.trainingRecordId || '').filter(Boolean))];

export interface TrainingRecord { id: string; title: string; day: string; listed: boolean; cancelled: boolean }

// The records a batch can owe on: linked ones, plus the year's listed climbs (the calendar drops past years). Nobody owes on a cancelled one.
export function batchRecords(year: string, linked: string[], records: TrainingRecord[]): { id: string; title: string; deleted: boolean }[] {
  const known = new Map(records.map((r) => [r.id, r]));
  const dated = records.filter((r) => r.listed && r.day.startsWith(`${year}-`)).map((r) => r.id);
  return [...new Set([...linked, ...dated])].filter((id) => !known.get(id)?.cancelled)
    .map((id) => ({ id, title: known.get(id)?.title ?? 'a deleted Training record', deleted: !known.has(id) }));
}

function balanceText(uid: string, dues: Due[], balance: number, incomplete: boolean): string {
  if (!uid) return 'No account';
  if (incomplete) return balance ? `${balance} + unknown` : 'Unknown';
  if (!dues.length) return 'Not registered';
  if (dues.every((d) => d.waitlisted)) return 'Waitlisted';
  if (!dues.some((d) => d.tba)) return String(balance);
  return balance ? `${balance} + TBA` : 'TBA';
}

// incomplete: a record could not be read. Matched by account: a trainee added by name only has no registration to owe on.
export const withDues = (rows: TraineeRow[], dues: Due[], incomplete = false): TraineeRow[] => rows.map((r) => {
  const all = r.uid ? dues.filter((d) => d.uid === r.uid) : [];
  const mine = all.filter((d) => d.amount > 0);
  const balance = mine.reduce((t, d) => t + Math.round(d.amount * 100), 0) / 100;
  return { ...r, dues: mine, balance, balanceText: balanceText(r.uid, all, balance, incomplete) };
});

// Why a trainee shows no amount (#860), so nobody reads a blank as paid up. '' = the amount is known, or not loaded.
const UNCLEAR: [RegExp, string][] = [[/TBA$/, 'Some fees not set'], [/nknown$/, 'Balance unknown'], [/^No account$/, 'Balance: no account'], [/^Not registered$/, 'Not registered for fees'], [/^Waitlisted$/, 'Waitlisted']];
export const unclearBalance = (r: TraineeRow) => UNCLEAR.find(([sign]) => sign.test(r.balanceText))?.[1] ?? '';

export type TraineeSort = 'name' | 'attended' | 'status' | 'balance';
const STATUS_ORDER: Record<TraineeStatus, number> = { behind: 0, 'on-track': 1, complete: 2 };
const SORTS: Record<TraineeSort, (a: TraineeRow, b: TraineeRow) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  attended: (a, b) => b.attended.length - a.attended.length || a.name.localeCompare(b.name),
  status: (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name),
  balance: (a, b) => b.balance - a.balance || a.name.localeCompare(b.name),
};

// Name or nickname search (accents and case ignored), then the chosen order; behind first under 'status'.
export function viewTrainees(rows: TraineeRow[], q: string, sort: TraineeSort, nicks: Record<string, string> = {}): TraineeRow[] {
  const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const needle = fold(q.trim());
  return rows.filter((r) => !needle || fold(`${r.name} ${nicks[r.uid] ?? ''}`).includes(needle)).sort(SORTS[sort]);
}

// Per session: trainees on it, how many attended, and a flag when it's been held but nobody is ticked yet.
export function sessionTotals(sessions: CalendarEvent[], rows: TraineeRow[], today = new Date().toISOString().slice(0, 10)) {
  return sessions.map((s) => {
    const id = eventId(s);
    const enrolled = rows.filter((r) => r.entries[id]).length;
    const attended = rows.filter((r) => r.attended.includes(id)).length;
    return { id, enrolled, attended, unrecorded: enrolled > 0 && attended === 0 && (s.end || s.start) < today };
  });
}

const STATUS_LABEL: Record<TraineeStatus, string> = { complete: 'Graduated', behind: 'Behind', 'on-track': 'On track' };

// Names, attendance and what is left (no contact details): what TCom reports to ExeCom.
export function trackerCsvRows(sessions: CalendarEvent[], rows: TraineeRow[], balanceHeading = ''): string[][] {
  return [
    ['Trainee', 'Status', 'Attended', ...sessions.map((s) => `${s.start} ${s.title}${s.required ? ' (required)' : ''}`), 'Missed required', 'Required to go', 'Oath taken', ...(balanceHeading ? [balanceHeading] : [])],
    ...rows.map((r) => [r.name, STATUS_LABEL[r.status], `${r.attended.length}/${sessions.length}`,
      ...sessions.map((s) => {
        const id = eventId(s);
        if (r.attended.includes(id)) return 'Yes';
        return r.entries[id] ? 'No' : '';
      }), r.missed.map((m) => m.title).join('; '), r.missing.filter((m) => !r.missed.includes(m)).map((m) => m.title).join('; '), r.oathTaken ? 'Yes' : '', ...(balanceHeading ? [r.balanceText] : [])]),
  ];
}
