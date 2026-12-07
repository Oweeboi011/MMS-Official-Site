import { useState } from 'react';
import { dateLabel } from '../data/entryBlocks';
import { eventKey, type CalendarEvent } from '../lib/monthGrid';

// Link that opens this event's details on the calendar page.
const eventLink = (e: CalendarEvent) =>
  `${window.location.origin}${window.location.pathname}?event=${encodeURIComponent(eventKey(e))}`;

// Phone share sheet when there is one; otherwise copy the event's link.
export default function EventShare({ event }: { event: CalendarEvent }) {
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
