import { Link } from 'react-router-dom';
import { calendarFileName, eventCalendar } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { rowsFromForm } from '../data/records';
import { downloadIcs } from '../lib/downloadIcs';
import type { CalendarEvent } from '../lib/monthGrid';
import type { EventRsvps } from '../services/useEventRsvps';
import RsvpButtons from './RsvpButtons';

interface Props { event: CalendarEvent; id: string; course: string; rsvps: EventRsvps; onEdit: () => void }

// Back to the course, jump to the trainees, edit in place (the editor checks the real rights).
function Actions({ event, course, rsvps, onEdit }: Omit<Props, 'id'>) {
  return (
    <div className="aside-actions">
      <button type="button" className="btn" onClick={() => downloadIcs(eventCalendar(event, new Date()), calendarFileName(event.title))}>Add to calendar</button>
      {course ? <Link className="btn" to={`/training/${event.course}`}>All training courses</Link> : <Link className="btn" to="/activities/calendar">Calendar of activities</Link>}
      {event.course === 'bmcm' && (rsvps.member || rsvps.admin) && <a className="btn" href="#trainees">Trainees</a>}
      {rsvps.editor && <button type="button" className="btn" onClick={onEdit}>{course ? 'Edit course' : 'Edit event'}</button>}
    </div>
  );
}

function Glance({ event, course }: { event: CalendarEvent; course: string }) {
  const speakers = rowsFromForm(event.speakers).map((r) => String(r.name ?? '').trim()).filter(Boolean);
  const facts: [string, string][] = [['Type', event.kind], ['Course', course], ['Where', event.detail ?? ''], ['Speakers', speakers.join(', ')]];
  return (
    <section className="aside-card" aria-labelledby="glance-title">
      <h2 id="glance-title">At a glance</h2>
      <dl className="fact-list">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}

// An event's summary card column, like a climb's: when and where, Going / Interested, and what to do next.
export default function EventAside({ event, id, course, rsvps, onEdit }: Props) {
  return (
    <aside className="climb-aside" aria-label="Event summary">
      {event.poster && <a href={event.poster} target="_blank" rel="noopener noreferrer"><img className="poster-preview" src={event.poster} alt={`Poster: ${event.title} (opens in new tab)`} /></a>}
      <div className="aside-card is-primary">
        <p className="aside-tags">
          <span className="aside-tag">{course || event.kind}</span>
          {event.course === 'bmcm' && <span className="aside-tag is-muted">MMS members only</span>}
        </p>
        <p className="aside-when"><strong>{`${dateLabel(event.start, event.end)}, ${event.start.slice(0, 4)}`}</strong>{event.detail && <span>{event.detail}</span>}</p>
        <RsvpButtons id={id} title={event.title} rsvps={rsvps} roster={event.course === 'bmcm'} />
        {rsvps.error && <p role="alert">{rsvps.error}</p>}
        <Actions event={event} course={course} rsvps={rsvps} onEdit={onEdit} />
      </div>
      <Glance event={event} course={course} />
    </aside>
  );
}
