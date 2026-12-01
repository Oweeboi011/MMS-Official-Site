import { eventCalendar, calendarFileName } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { downloadIcs } from '../lib/downloadIcs';
import { relativeLabel, type CalendarEvent } from '../lib/monthGrid';
import { kindClass } from './CalendarGrid';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

interface Props { event: CalendarEvent; today: string; past: boolean; next: boolean; onOpen: (event: CalendarEvent) => void }

// One activity as a social-style event card: coloured cover with a date badge, title, venue, status and quick actions.
export default function EventCard({ event, today, past, next, onOpen }: Props) {
  const soon = relativeLabel(event, today);
  return (
    <li className={`event-card ${kindClass(event.kind)}${past ? ' is-past' : ''}`}>
      <div className="event-cover" aria-hidden="true">
        <span className="event-badge"><span>{MONTHS[Number(event.start.slice(5, 7)) - 1]}</span><span className="event-day">{Number(event.start.slice(8))}</span></span>
        <span className="event-kind">{event.kind}</span>
      </div>
      <div className="event-body">
        <p className="event-when">{dateLabel(event.start, event.end)}{soon && <span className="event-soon"> · {soon}</span>}</p>
        <h5><strong><button type="button" className="cal-link" onClick={() => onOpen(event)}>{event.title}</button></strong></h5>
        {event.detail && <p className="event-where">{event.detail}</p>}
        <p className="cal-tags">
          {past && <span>Done</span>}
          {next && <span className="cal-next">Next up</span>}
        </p>
        <div className="event-card-actions">
          <button type="button" className="chip" aria-label={`Details: ${event.title}`} onClick={() => onOpen(event)}>Details</button>
          <button type="button" className="chip" aria-label={`Add ${event.title} to calendar`} onClick={() => downloadIcs(eventCalendar(event, new Date()), calendarFileName(event.title))}>Add to calendar</button>
        </div>
      </div>
    </li>
  );
}
