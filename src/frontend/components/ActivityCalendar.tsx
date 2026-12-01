import { useState } from 'react';
import { dateLabel } from '../data/entryBlocks';
import { manilaDay } from '../lib/manila';
import { eventsOnDay, firstEventDay, initialMonth, shiftMonth, type CalendarEvent, type Month } from '../lib/monthGrid';
import ActivityTimeline from './ActivityTimeline';
import CalendarGrid, { dayTitle, kindClass } from './CalendarGrid';
import EventDetails from './EventDetails';

const eventKey = (e: CalendarEvent) => `${e.start}-${e.title}`;

// Month calendar with the chosen day's activities under it, then the full timeline.
export default function ActivityCalendar({ events }: { events: CalendarEvent[] }) {
  const [today] = useState(() => manilaDay(new Date()));
  const [month, setMonth] = useState<Month>(() => initialMonth(events, today));
  const [selected, setSelected] = useState<string | null>(() => firstEventDay(events, initialMonth(events, today)));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = events.find((e) => eventKey(e) === openKey); // looked up live, so edits or removals show at once
  const setOpen = (e: CalendarEvent) => setOpenKey(eventKey(e));
  const goTo = (by: number) => {
    const next = shiftMonth(month, by);
    setMonth(next);
    setSelected(firstEventDay(events, next));
  };
  const onDay = selected ? eventsOnDay(events, selected) : [];
  return (
    <>
      <CalendarGrid events={events} month={month} today={today} selected={selected} onSelect={setSelected} onMonth={goTo} onOpen={setOpen} />
      <div className="cal-day" aria-live="polite">
        {selected ? (
          <>
            <h3>{dayTitle(selected)}</h3>
            {onDay.length === 0 && <p>No activities on this day.</p>}
            <ul>
              {onDay.map((e) => (
                <li key={`${e.start}-${e.title}`} className={kindClass(e.kind)}>
                  <button type="button" className="cal-link" onClick={() => setOpen(e)}>{e.title}</button> · {dateLabel(e.start, e.end)} · {e.kind}{e.detail ? ` · ${e.detail}` : ''}
                </li>
              ))}
            </ul>
          </>
        ) : <p>Select a day to see its activities.</p>}
      </div>
      <h3 className="cal-heading">Timeline</h3>
      <ActivityTimeline events={events} today={today} onOpen={setOpen} />
      {open && <EventDetails event={open} onClose={() => setOpenKey(null)} />}
    </>
  );
}
