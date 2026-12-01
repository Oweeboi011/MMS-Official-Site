import { isPast, monthOf, sortEvents, type CalendarEvent } from '../lib/monthGrid';
import { monthTitle } from './CalendarGrid';
import EventCard from './EventCard';

// Every activity in date order, grouped by month; finished ones are dimmed and labelled, the next one is flagged.
export default function ActivityTimeline({ events, today, onOpen }: { events: CalendarEvent[]; today: string; onOpen: (event: CalendarEvent) => void }) {
  const sorted = sortEvents(events);
  const next = sorted.find((e) => !isPast(e, today));
  const groups = sorted.reduce<{ key: string; items: CalendarEvent[] }[]>((acc, e) => {
    const key = monthTitle(monthOf(e.start));
    const last = acc[acc.length - 1];
    if (last?.key === key) last.items.push(e);
    else acc.push({ key, items: [e] });
    return acc;
  }, []);
  return (
    <div className="cal-timeline">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.key}>
          <h4>{g.key}</h4>
          <ul className="event-cards">
            {g.items.map((e) => <EventCard key={`${e.start}-${e.title}`} event={e} today={today} past={isPast(e, today)} next={e === next} onOpen={onOpen} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
