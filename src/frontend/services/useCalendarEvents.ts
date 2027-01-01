// Loads only with the calendar and event pages, not with the first page.
import { climbEvents, toClimb } from '../data/climbs';
import { withClimbEvents } from '../data/calendarMerge';
import { manilaDay } from '../lib/manila';
import type { CalendarEvent } from '../lib/monthGrid';
import { loadClimbLog } from './publicData';
import { useLoaded } from './useSiteData';

// Every dated climb, past years too.
export function useClimbEvents(): CalendarEvent[] {
  const now = new Date();
  return climbEvents((useLoaded(loadClimbLog) ?? []).flatMap((d) => toClimb(d, now) ?? []));
}

// The calendar's events with the climbs among them.
export const useCalendarEvents = (events: CalendarEvent[]): CalendarEvent[] => withClimbEvents(events, useClimbEvents(), manilaDay(new Date()));
