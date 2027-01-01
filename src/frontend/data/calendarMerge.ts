// How climbs, calendar events and Training records share one calendar. Own file: loads with calendar pages only.
import { slug } from '../lib/climbAddress';
import type { CalendarEvent } from '../lib/monthGrid';
import { samplesLeft } from './entryBlocks';

// Same day and title, whatever the punctuation.
export const sameDayTitle = (a: Pick<CalendarEvent, 'start' | 'title'>, b: Pick<CalendarEvent, 'start' | 'title'>) => a.start === b.start && slug(a.title) === slug(b.title);

const CLIMB_KINDS = new Set(['Open Climb', 'Special']);
const hasOwnPage = (e: CalendarEvent) => Boolean(e.course || e.trainingRecordId || e.details || e.itinerary || e.agenda || e.speakers || e.officers || e.team);

// The climb a bare calendar entry only announces: linked by roster, or the same dates and title.
export function climbOf(e: CalendarEvent, climbs: CalendarEvent[]): CalendarEvent | undefined {
  if (e.climbId || !CLIMB_KINDS.has(e.kind) || hasOwnPage(e)) return undefined;
  return climbs.find((c) => c.climbId && c.kind === 'Open Climb'
    && ((e.rosterId && c.rosterId === e.rosterId) || (sameDayTitle(c, e) && (c.end ?? c.start) === (e.end ?? e.start))));
}

// A climb takes the place of a matching calendar event.
export function withClimbEvents(events: CalendarEvent[], climbs: CalendarEvent[]): CalendarEvent[] {
  if (!climbs.length) return events;
  return [...samplesLeft(events, climbs).filter((e) => !climbOf(e, climbs)), ...climbs].sort((a, b) => a.start.localeCompare(b.start));
}

// Display only (the trainee tracker keeps them): a record a session links to is its enrolment page, not another event.
export function withoutLinkedRecords(events: CalendarEvent[]): CalendarEvent[] {
  const linked = new Set(events.flatMap((e) => (e.trainingRecordId && !e.removed ? [e.trainingRecordId] : [])));
  return linked.size ? events.filter((e) => !e.climbId || !linked.has(e.climbId)) : events;
}
