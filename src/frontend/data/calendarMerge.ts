// How climbs, calendar events and Training records share one calendar. Own file: loads with calendar pages only.
import { slug } from '../lib/climbAddress';
import { isPast, type CalendarEvent } from '../lib/monthGrid';
import { samplesLeft } from './entryBlocks';

// Same day and title, whatever the punctuation.
export const sameDayTitle = (a: Pick<CalendarEvent, 'start' | 'title'>, b: Pick<CalendarEvent, 'start' | 'title'>) => a.start === b.start && slug(a.title) === slug(b.title);

const CLIMB_KINDS = new Set(['Open Climb', 'Special']);
const isSession = (e: CalendarEvent) => Boolean(e.course || e.trainingRecordId);
const lastDay = (e: CalendarEvent) => e.end ?? e.start;

// The climb a published entry announces: same roster, or same dates and title. Never for sessions, outreach or other
// kinds (attendance hangs on them), nor for a new date announced after the climb was postponed.
function announced(e: CalendarEvent, climbs: CalendarEvent[]): CalendarEvent | undefined {
  if (e.climbId || isSession(e) || !CLIMB_KINDS.has(e.kind)) return undefined;
  return climbs.find((c) => c.climbId && !(c.postponed && e.start > c.start)
    && ((e.rosterId && c.rosterId === e.rosterId) || (sameDayTitle(c, e) && lastDay(c) === lastDay(e))));
}

// Where a bare entry's page sends visitors; an entry with its own content keeps its page.
export function climbOf(e: CalendarEvent, climbs: CalendarEvent[]): CalendarEvent | undefined {
  const own = e.url || e.details || e.itinerary || e.agenda || e.speakers || e.officers || e.team || e.photos;
  return own ? undefined : announced(e, climbs);
}

// A climb takes the place of a bare entry, and its poster when the climb has none. A postponed climb whose date passed
// did not happen: neither is listed.
export function withClimbEvents(events: CalendarEvent[], climbs: CalendarEvent[], today: string): CalendarEvent[] {
  if (!climbs.length) return events;
  const samples = new Set(samplesLeft(events.filter((e) => !e.entryId), climbs));
  const shown: CalendarEvent[] = [];
  const posters = new Map<string | undefined, string>();
  for (const e of events) {
    const climb = announced(e, climbs);
    if (climb && e.poster) posters.set(climb.climbId, e.poster);
    if (!climbOf(e, climbs) && (e.entryId || samples.has(e))) shown.push(e);
  }
  const listed = climbs.filter((c) => !(c.postponed && isPast(c, today))).map((c) => ({ ...c, poster: c.poster ?? posters.get(c.climbId) }));
  return [...shown, ...listed].sort((a, b) => a.start.localeCompare(b.start));
}

// Display only (trackers and oath pickers need them all): each activity once. A linked session stands for its Training
// record; otherwise the climb or record, where people sign up, stands for an entry with the same title and dates.
export function withoutRepeats(events: CalendarEvent[]): CalendarEvent[] {
  const linked = new Set(events.flatMap((e) => (e.trainingRecordId && !e.removed ? [e.trainingRecordId] : [])));
  const climbs = events.filter((e) => e.climbId && !linked.has(e.climbId));
  const records = climbs.filter((c) => c.kind === 'Training');
  return events.filter((e) => {
    if (e.climbId) return !linked.has(e.climbId);
    if (isSession(e) || e.kind === 'Training') return e.trainingRecordId || !records.some((r) => sameDayTitle(r, e) && lastDay(r) === lastDay(e));
    return !announced(e, climbs);
  });
}
