// Loads only with the calendar and event pages, not with the first page.
import { climbEvents, toClimb } from '../data/climbs';
import { withClimbEvents } from '../data/calendarMerge';
import type { CalendarEvent } from '../lib/monthGrid';
import { loadClimbLog } from './publicData';
import { useClimbSchedule, useLoaded } from './useSiteData';

// Every dated climb, past years too (live only; the sample climbs have no dates).
function useDatedClimbs() {
  const { upcoming, completed, loading } = useClimbSchedule(null, 'all');
  const log = useLoaded(loadClimbLog);
  const now = new Date();
  const listed = new Set([...completed, ...upcoming].map((c) => c.id));
  const earlier = (log ?? []).flatMap((d) => toClimb(d, now) ?? []).filter((c) => !listed.has(c.id));
  return { climbs: climbEvents([...earlier, ...completed, ...upcoming]), loading: loading || log === undefined };
}

export function useCalendar(events: CalendarEvent[]): { events: CalendarEvent[]; loading: boolean } {
  const { climbs, loading } = useDatedClimbs();
  return { events: withClimbEvents(events, climbs), loading };
}

export const useCalendarEvents = (events: CalendarEvent[]): CalendarEvent[] => useCalendar(events).events;
