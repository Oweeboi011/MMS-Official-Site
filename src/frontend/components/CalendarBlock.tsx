import { withoutLinkedRecords } from '../data/calendarMerge';
import type { CalendarEvent } from '../lib/monthGrid';
import { useCalendarEvents } from '../services/useCalendarEvents';
import ActivityCalendar from './ActivityCalendar';

// Calendar events and the climbs together.
export default function CalendarBlock({ events }: { events: CalendarEvent[] }) {
  return <ActivityCalendar events={withoutLinkedRecords(useCalendarEvents(events))} />;
}
