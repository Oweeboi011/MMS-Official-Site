// Loads only with the calendar and event pages, not with the first page.
import { climbEvents, toClimb } from '../data/climbs';
import { withClimbEvents } from '../data/calendarMerge';
import type { CalendarEvent } from '../lib/monthGrid';
import { loadClimbLog } from './publicData';
import { useLoaded } from './useSiteData';

// The calendar's events plus every dated climb, past years too. A postponed climb whose date passed hasn't happened.
export function useCalendarEvents(events: CalendarEvent[]): CalendarEvent[] {
  const now = new Date();
  const climbs = (useLoaded(loadClimbLog) ?? []).flatMap((d) => toClimb(d, now) ?? []).filter((c) => !(c.over && c.postponed));
  return withClimbEvents(events, climbEvents(climbs));
}
