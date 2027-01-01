import { lazy, Suspense, useState } from 'react';
import { sameDayTitle } from '../data/calendarMerge';
import { dateLabel } from '../data/entryBlocks';
import { manilaDay } from '../lib/manila';
import { eventImage } from '../data/samplePoster';
import { eventKey, eventsOnDay, firstEventDay, initialMonth, isPast, shiftMonth, type CalendarEvent, type Month } from '../lib/monthGrid';
import { useSignedIn } from '../services/useSignedIn';
import ActivityTimeline from './ActivityTimeline';
import CalendarGrid, { dayTitle, kindClass } from './CalendarGrid';
import EventCards from './EventCards';
import EventDetails from './EventDetails';

const AddEvent = lazy(() => import('./AddEvent')); // signed-in only: keeps the editor buttons off the public bundle

// A shared link (?event=…) opens that event's details.
const linkedEvent = () => new URLSearchParams(window.location.search).get('event');

// An older link may punctuate the title differently from the climb that took the event's place.
const findEvent = (events: CalendarEvent[], key: string) =>
  events.find((e) => eventKey(e) === key) ?? events.find((e) => sameDayTitle(e, { start: key.slice(0, 10), title: key.slice(11) }));

// Until someone picks a day: the next activity, which can change as climbs load.
function usePickedDay(events: CalendarEvent[], today: string) {
  const [picked, setPicked] = useState<{ month: Month; selected: string | null } | null>(null);
  if (picked) return { ...picked, setPicked };
  const month = initialMonth(events, today);
  return { month, selected: firstEventDay(events, month), setPicked };
}

// Upcoming event cards, the month calendar with the chosen day's activities, then the full timeline.
export default function ActivityCalendar({ events }: { events: CalendarEvent[] }) {
  const [today] = useState(() => manilaDay(new Date()));
  const { month, selected, setPicked } = usePickedDay(events, today);
  const [openKey, setOpenKey] = useState<string | null>(linkedEvent);
  const open = openKey ? findEvent(events, openKey) : undefined; // looked up live, so edits or removals show at once
  const setOpen = (e: CalendarEvent) => setOpenKey(eventKey(e));
  const close = () => {
    setOpenKey(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('event')) { url.searchParams.delete('event'); window.history.replaceState(window.history.state, '', url); }
  };
  const goTo = (by: number) => {
    const next = shiftMonth(month, by);
    setPicked({ month: next, selected: firstEventDay(events, next) });
  };
  const onDay = selected ? eventsOnDay(events, selected) : [];
  const who = useSignedIn();
  const past = events.filter((e) => isPast(e, today)).length;
  return (
    <>
      {who.uid && <Suspense fallback={null}><AddEvent day={selected ?? today} /></Suspense>}
      <h3 className="cal-heading">Upcoming events</h3>
      <p className="climb-muted">{events.length - past} upcoming · {past} past</p>
      <EventCards events={events} today={today} onOpen={setOpen} />
      <h3 className="cal-heading">Calendar</h3>
      <CalendarGrid events={events} month={month} today={today} selected={selected} onSelect={(day) => setPicked({ month, selected: day })} onMonth={goTo} onOpen={setOpen} />
      <div className="cal-day" aria-live="polite">
        {selected ? (
          <>
            <h3>{dayTitle(selected)}</h3>
            {onDay.length === 0 && <p>No activities on this day.</p>}
            <ul>
              {onDay.map((e) => (
                <li key={`${e.start}-${e.title}`} className={`${kindClass(e.kind)} has-poster`}>
                  <button type="button" className="cal-thumb" onClick={() => setOpen(e)} aria-label={`Details: ${e.title}`}><img src={eventImage(e)} alt="" loading="lazy" /></button>
                  <button type="button" className="cal-link" onClick={() => setOpen(e)}>{e.title}</button> · {dateLabel(e.start, e.end)} · {e.kind}{e.detail ? ` · ${e.detail}` : ''}
                </li>
              ))}
            </ul>
          </>
        ) : <p>Select a day to see its activities.</p>}
      </div>
      <h3 className="cal-heading">Timeline</h3>
      {/* Repeats the calendar as one long list (~5,000 px on a phone), so it opens on request. */}
      <details className="cal-timeline">
        <summary>Show all {events.length} activities ({past} past)</summary>
        <ActivityTimeline events={events} today={today} onOpen={setOpen} />
      </details>
      {open && <EventDetails event={open} canEdit={Boolean(who.uid) && !open.climbId /* the editor checks the real rights */} canRemove={who.admin && !open.climbId} onClose={close} />}
    </>
  );
}
