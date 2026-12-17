import { useState } from 'react';
import { calendarFileName, googleCalendarUrl, icsOf, type CalendarEntry } from '../data/calendar';
import { isCalendarAdded, markCalendarAdded } from '../lib/calendarAdded';
import { downloadIcs } from '../lib/downloadIcs';

// Google Calendar (pre-filled form) or a .ics for Apple, Outlook and phones. "Added" is remembered on this device only.
export default function AddToCalendar({ entry }: { entry: CalendarEntry | null }) {
  const [added, setAdded] = useState(() => !!entry && isCalendarAdded(entry.uid));
  if (!entry) return null;
  const toGoogle = () => { markCalendarAdded(entry.uid); setAdded(true); };
  return (
    <details className="cal-add">
      <summary className="btn" aria-label={`Add to calendar: ${entry.title}`}>{added ? 'Added to calendar ✓' : 'Add to calendar'}</summary>
      <div className="cal-add-menu">
        {added && <p className="climb-muted">You added this to Google Calendar on this device. Adding it again makes a second copy.</p>}
        <a className="btn" href={googleCalendarUrl(entry)} target="_blank" rel="noopener noreferrer" onClick={toGoogle}>{added ? 'Open in Google Calendar again' : 'Google Calendar'}</a>
        <button type="button" className="btn" onClick={() => downloadIcs(icsOf(entry, new Date()), calendarFileName(entry.title))}>Apple, Outlook or phone (.ics)</button>
      </div>
    </details>
  );
}
