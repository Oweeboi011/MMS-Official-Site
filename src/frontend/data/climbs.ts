// `climbs` docs (old Open Climbs shape) → schedule rows. Rules: docs/guides/CONTEXT.md#climbs.
import type { Doc } from '../lib/firestoreRest';
import type { CalendarEvent } from '../lib/monthGrid';
import { fromManilaDay, manilaDay, manilaYear } from '../lib/manila';
import type { Difficulty, OpenClimb } from './content';

export interface ScheduleClimb extends OpenClimb {
  id?: string;
  rosterId?: string;
  start?: Date;
  end?: Date;
  over: boolean;
  postponed?: boolean;
  rating?: string; // Philippine scale, e.g. "4/9"
  poster?: string; // https image: climb page and calendar
  eventId?: string; // announced on the calendar only: opens /events/:id
  slotsLeft?: number; // maxParticipants − registrationCount (old app ClimbCard); the server waitlists past it
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const TYPES: Record<string, OpenClimb['type']> = { minor: 'Minor', major: 'Major', special: 'Special', training: 'Training' };
const STATUSES: Record<string, OpenClimb['status']> = { closed: 'Closed', planned: 'Planned' };
// Training climbs (BMCM) take MMS members only and list on the BMCM page, not Open Climbs.
export const isTraining = (c: { type?: string }) => c.type === 'Training';
// How a climb is described when shared or exported: training climbs never say guests are welcome.
export const climbAudience = (c: { type?: string }) => (isTraining(c) ? 'MMS training climb (BMCM), members only' : 'MMS open climb, guests welcome');
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'Asia/Manila' });

function toDate(v: unknown): Date | undefined {
  if (v instanceof Date) return v;
  return /^\d{4}-\d{2}-\d{2}$/.test(str(v)) ? fromManilaDay(str(v)) : undefined;
}

// 1–2 easy, 3–4 moderate, 5–9 advanced: the old app's climb-card badges (owner decision 2026-11-09; CONTEXT.md).
function difficultyOf(rating: string): Difficulty {
  const n = Number(/^(\d)\s*\/\s*9$/.exec(rating)?.[1]);
  if (!n) return 'Not yet rated';
  if (n <= 2) return 'Easy';
  return n <= 4 ? 'Moderate' : 'Advanced';
}

function dateRange(start: Date, end: Date | undefined): string {
  const [s, e] = [start, end ?? start].map((d) => ({ m: monthFmt.format(d), d: Number(manilaDay(d).slice(8)) }));
  if (manilaDay(start) === manilaDay(end ?? start)) return `${s.m} ${s.d}`;
  return s.m === e.m ? `${s.m} ${s.d}–${e.d}` : `${s.m} ${s.d} – ${e.m} ${e.d}`;
}

// A bare number (typed or saved as text) is metres; anything with its own unit stays as written.
const elevationOf = (v: unknown) => {
  const typed = typeof v === 'number' ? String(v) : str(v);
  const raw = typed.replaceAll(',', '');
  if (!/^\d+(\.\d+)?$/.test(raw)) return typed || undefined;
  return `${Number(raw).toLocaleString('en-US')}m`;
};

// Drafts and cancelled climbs never reach the public schedule.
export const isPublic = (d: Doc) => !['draft', 'cancelled'].includes(str(d.status)) && str(d.cancellationStatus) !== 'cancelled';
const isOver = (d: Doc, last: Date | undefined, now: Date) => str(d.status) === 'completed' || (!!last && manilaDay(last) < manilaDay(now));

function datesOf(d: Doc, start: Date | undefined, end: Date | undefined) {
  if (!start) return { day: '', month: str(d.month), dates: str(d.dateLabel) || 'Dates to follow' };
  return { day: manilaDay(start).slice(8), month: monthFmt.format(start), dates: str(d.dateLabel) || dateRange(start, end) };
}

export const toClimb = (d: Doc, now: Date): ScheduleClimb | null => (isPublic(d) ? mapClimb(d, now) : null);

function slotsOf(d: Doc): number | undefined {
  const max = typeof d.maxParticipants === 'number' ? d.maxParticipants : 0;
  if (max <= 0) return undefined;
  return Math.max(max - (typeof d.registrationCount === 'number' ? d.registrationCount : 0), 0);
}

export function mapClimb(d: Doc, now: Date): ScheduleClimb {
  const start = toDate(d.startDate);
  const end = toDate(d.endDate);
  const rating = str(d.difficulty);
  return {
    id: str(d.id) || undefined,
    rosterId: str(d.rosterId) || undefined,
    start,
    end,
    over: isOver(d, end ?? start, now),
    postponed: str(d.cancellationStatus) === 'postponed',
    title: str(d.title),
    location: str(d.location),
    ...datesOf(d, start, end),
    difficulty: difficultyOf(rating),
    rating: rating || undefined,
    elevation: elevationOf(d.elevation),
    distance: str(d.roundTripDistance) || undefined,
    type: TYPES[str(d.type).toLowerCase()] ?? 'Minor',
    status: STATUSES[str(d.status)] ?? 'Open',
    completed: str(d.status) === 'completed' || undefined,
    slotsLeft: slotsOf(d),
    poster: str(d.poster).startsWith('https://') ? str(d.poster) : undefined,
  };
}

const time = (c: ScheduleClimb) => c.start?.getTime() ?? Infinity;

// Upcoming: not over, soonest first (undated last). Completed: over in `year`, newest first.
export function splitSchedule(climbs: ScheduleClimb[], year: number) {
  return {
    upcoming: climbs.filter((c) => !c.over).sort((a, b) => time(a) - time(b)),
    completed: climbs.filter((c) => c.over && c.start && manilaYear(c.start) === year).sort((a, b) => time(b) - time(a)),
  };
}

// Open and special climbs posted on the calendar before their climb page exists (e.g. next year's): listed as
// Announced, linking to the event. Skipped once a climb record starts the same day.
const ENTRY_TYPES: Record<string, OpenClimb['type']> = { climb: 'Open Climb', special: 'Special' };
export function announcedClimbs(entries: Doc[], climbs: ScheduleClimb[], now: Date): ScheduleClimb[] {
  const today = manilaDay(now);
  const taken = new Set(climbs.flatMap((c) => (c.start ? [manilaDay(c.start)] : [])));
  return entries.flatMap((e) => {
    const d = (e.data ?? {}) as Doc;
    const date = str(d.date);
    const type = ENTRY_TYPES[str(d.kind)];
    if (!type || !/^\d{4}-\d{2}-\d{2}$/.test(date) || str(d.removed) === '1' || (str(d.endDate) || date) < today || taken.has(date)) return [];
    const start = fromManilaDay(date);
    const end = /^\d{4}-\d{2}-\d{2}$/.test(str(d.endDate)) ? fromManilaDay(str(d.endDate)) : undefined;
    return [{ eventId: str(e.id), title: str(e.title), location: str(d.place), type, status: 'Planned' as const, over: false, start, end, difficulty: 'Not yet rated' as Difficulty, ...datesOf({}, start, end) }];
  });
}

// Open and training climbs on the calendar: each dated climb is an event that links to its page (details and sign-up).
export function climbEvents(climbs: ScheduleClimb[]): CalendarEvent[] {
  return climbs.filter((c) => c.id && c.start).map((c) => ({
    start: manilaDay(c.start as Date), end: c.end ? manilaDay(c.end) : undefined, title: c.title, kind: isTraining(c) ? 'Training' : 'Open Climb',
    detail: c.location || undefined, details: [c.type, c.rating ? `${c.difficulty} (${c.rating})` : c.difficulty, c.postponed ? 'Postponed' : c.status].filter(Boolean).join(' \u00b7 '),
    climbId: c.id, rosterId: c.rosterId, poster: c.poster, postponed: c.postponed || undefined,
  }));
}
