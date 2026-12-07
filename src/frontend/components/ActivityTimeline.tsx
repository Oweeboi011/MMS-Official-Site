import { useState } from 'react';
import { isPast, monthOf, sortEvents, type CalendarEvent } from '../lib/monthGrid';
import { monthTitle } from './CalendarGrid';
import EventCard from './EventCard';

// Activities in date order, grouped by month, the next one flagged. Finished ones sit behind a toggle unless nothing is upcoming.
export default function ActivityTimeline({ events, today, onOpen }: { events: CalendarEvent[]; today: string; onOpen: (event: CalendarEvent) => void }) {
  const [showPast, setShowPast] = useState(false);
  const sorted = sortEvents(events);
  const upcoming = sorted.filter((e) => !isPast(e, today));
  const earlier = sorted.length - upcoming.length;
  const collapsible = earlier > 0 && upcoming.length > 0;
  const listed = collapsible && !showPast ? upcoming : sorted;
  const noun = earlier === 1 ? 'activity' : 'activities';
  const toggleLabel = showPast ? 'Hide earlier activities' : `Show ${earlier} earlier ${noun}`;
  const next = upcoming[0];
  const groups = listed.reduce<{ key: string; items: CalendarEvent[] }[]>((acc, e) => {
    const key = monthTitle(monthOf(e.start));
    const last = acc[acc.length - 1];
    if (last?.key === key) last.items.push(e);
    else acc.push({ key, items: [e] });
    return acc;
  }, []);
  return (
    <div className="cal-timeline">
      {collapsible && (
        <button type="button" className="chip" aria-expanded={showPast} onClick={() => setShowPast(!showPast)}>
          {toggleLabel}
        </button>
      )}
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
