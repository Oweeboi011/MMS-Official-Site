// How climbs, calendar events and Training records share one calendar. Own file: loads with calendar pages only.
import { slug } from '../lib/climbAddress';
import { isPast, type CalendarEvent } from '../lib/monthGrid';
import { samplesLeft } from './entryBlocks';

// Same day and title, whatever the punctuation.
export const sameDayTitle = (a: Pick<CalendarEvent, 'start' | 'title'>, b: Pick<CalendarEvent, 'start' | 'title'>) => a.start === b.start && slug(a.title) === slug(b.title);

const CLIMB_KINDS = new Set(['Open Climb', 'Special']);
const hasTrainees = (e: CalendarEvent) => Boolean(e.entryId && (e.course || e.trainingRecordId));
// A published entry with its own content or trainees keeps its page.
const hasOwnPage = (e: CalendarEvent) => hasTrainees(e) || Boolean(e.entryId && (e.url || e.details || e.itinerary || e.agenda || e.speakers || e.officers || e.team));

// The climb a bare calendar entry only announces: linked by roster, or the same dates and title.
export function climbOf(e: CalendarEvent, climbs: CalendarEvent[]): CalendarEvent | undefined {
  if (e.climbId || !CLIMB_KINDS.has(e.kind) || hasOwnPage(e)) return undefined;
  return climbs.find((c) => c.climbId && c.kind === 'Open Climb'
    && ((e.rosterId && c.rosterId === e.rosterId) || (sameDayTitle(c, e) && (c.end ?? c.start) === (e.end ?? e.start))));
}

// A climb takes the place of a matching calendar event (never a session: attendance hangs on it), and its poster when
// the climb has none. A postponed climb whose date passed did not happen: neither it nor its event is listed.
export function withClimbEvents(events: CalendarEvent[], climbs: CalendarEvent[], today: string): CalendarEvent[] {
  if (!climbs.length) return events;
  const kept = new Set(samplesLeft(events, climbs));
  const shown = events.filter((e) => hasTrainees(e) || (kept.has(e) && !climbOf(e, climbs)));
  const posters = new Map(events.flatMap((e) => (e.poster ? [[climbOf(e, climbs)?.climbId, e.poster] as const] : [])));
  const withPosters = climbs.filter((c) => !(c.postponed && isPast(c, today))).map((c) => ({ ...c, poster: c.poster ?? posters.get(c.climbId) }));
  return [...shown, ...withPosters].sort((a, b) => a.start.localeCompare(b.start));
}

// Display only (the trainee tracker keeps them): a session's Training record is its enrolment page, not another event.
export function withoutLinkedRecords(events: CalendarEvent[]): CalendarEvent[] {
  const linked = new Set(events.flatMap((e) => (e.trainingRecordId && !e.removed ? [e.trainingRecordId] : [])));
  const sessions = events.filter((e) => hasTrainees(e) && !e.removed);
  return events.filter((e) => !e.climbId || !(linked.has(e.climbId) || sessions.some((s) => sameDayTitle(s, e))));
}
