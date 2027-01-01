import { withoutLinkedRecords } from '../data/calendarMerge';
import type { CalendarEvent } from '../lib/monthGrid';
import { useCalendar } from '../services/useCalendarEvents';
import ActivityCalendar from './ActivityCalendar';

// Calendar events and the climbs together.
export default function CalendarBlock({ events }: { events: CalendarEvent[] }) {
  const calendar = useCalendar(events);
  return <ActivityCalendar key={String(calendar.loading) /* opens on the next activity again once the climbs are in */} events={withoutLinkedRecords(calendar.events)} />;
}
