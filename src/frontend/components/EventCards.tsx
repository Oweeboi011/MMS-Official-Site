import { useState } from 'react';
import { calendarFileName, eventCalendar } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { eventId } from '../data/eventRsvp';
import { downloadIcs } from '../lib/downloadIcs';
import { eventKey, isPast, sortEvents, type CalendarEvent } from '../lib/monthGrid';
import { useEventRsvps } from '../services/useEventRsvps';
import { kindClass } from './CalendarGrid';
import RsvpButtons from './RsvpButtons';

const MONTH = new Intl.DateTimeFormat('en-PH', { month: 'short', timeZone: 'UTC' });
const WEEKDAY = new Intl.DateTimeFormat('en-PH', { weekday: 'short', timeZone: 'UTC' });
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const SHOWN = 6;

// Link that opens this event's details on the calendar page.
const eventLink = (e: CalendarEvent) =>
  `${window.location.origin}${window.location.pathname}?event=${encodeURIComponent(eventKey(e))}`;

function ShareButton({ event }: { event: CalendarEvent }) {
  const [status, setStatus] = useState('');
  const share = () => {
    const url = eventLink(event);
    if (typeof navigator.share === 'function') {
      void navigator.share({ title: event.title, text: `${event.title} · ${dateLabel(event.start, event.end)}`, url }).catch(() => undefined);
      return;
    }
    navigator.clipboard.writeText(url).then(() => setStatus('Link copied.'), () => setStatus(`Copy this link: ${url}`));
  };
  return (
    <>
      <button type="button" className="btn" onClick={share} aria-label={`Share ${event.title}`}>Share</button>
      <span className="ev-status" role="status">{status}</span>
    </>
  );
}

// Facebook-style event cards for the activities still to come.
export default function EventCards({ events, today, onOpen }: { events: CalendarEvent[]; today: string; onOpen: (e: CalendarEvent) => void }) {
  const [all, setAll] = useState(false);
  const upcoming = sortEvents(events).filter((e) => !isPast(e, today));
  const shown = all ? upcoming : upcoming.slice(0, SHOWN);
  const rsvps = useEventRsvps(shown.map(eventId));
  if (upcoming.length === 0) return <p className="ev-empty">No upcoming activities yet. Check the calendar below for past ones.</p>;
  return (
    <>
      <ul className="ev-cards">
        {shown.map((e) => (
          <li key={eventKey(e)} className={`ev-card ${kindClass(e.kind)}`}>
            <div className={e.poster ? 'ev-cover has-poster' : 'ev-cover'}>
              {e.poster && <img src={e.poster} alt="" loading="lazy" />}
              <span>{e.kind}</span>
            </div>
            <div className="ev-body">
              <p className="ev-date" aria-hidden="true"><span>{MONTH.format(at(e.start))}</span><strong>{Number(e.start.slice(8, 10))}</strong></p>
              <div>
                <p className="ev-when">{WEEKDAY.format(at(e.start))}, {dateLabel(e.start, e.end)}{e.start <= today ? ' · Happening now' : ''}</p>
                <h3><button type="button" className="ev-title" onClick={() => onOpen(e)}>{e.title}</button></h3>
                {e.detail && <p className="ev-where">{e.detail}</p>}
                <RsvpButtons id={eventId(e)} title={e.title} rsvps={rsvps} />
              </div>
            </div>
            <div className="ev-actions">
              <button type="button" className="btn btn-primary" onClick={() => onOpen(e)}>Details</button>
              <button type="button" className="btn" onClick={() => downloadIcs(eventCalendar(e, new Date()), calendarFileName(e.title))} aria-label={`Add to calendar: ${e.title}`}>Add to calendar</button>
              <ShareButton event={e} />
            </div>
          </li>
        ))}
      </ul>
      {rsvps.error && <p className="account-message" role="alert">{rsvps.error}</p>}
      {upcoming.length > SHOWN && (
        <button type="button" className="btn ev-more" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `See all ${upcoming.length} upcoming`}</button>
      )}
    </>
  );
}
