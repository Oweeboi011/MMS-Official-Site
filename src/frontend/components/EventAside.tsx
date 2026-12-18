import { Link } from 'react-router-dom';
import { eventEntry } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { rowsFromForm } from '../data/records';
import AddToCalendar from './AddToCalendar';
import type { CalendarEvent } from '../lib/monthGrid';
import { useClimb } from '../services/useClimb';
import type { Who } from '../services/useSignedIn';

interface Props { event: CalendarEvent; course: string; who: Who; onEdit: () => void }

function TrainingRecordLink({ id }: { id: string }) {
  const record = useClimb(id);
  return record?.type === 'Training' ? <Link className="btn" to={`/climbs/${encodeURIComponent(id)}`}>Training record</Link> : null;
}

// Back to the course, jump to the trainees, edit in place (the editor checks the real rights).
function Actions({ event, course, who, onEdit }: Props) {
  return (
    <div className="aside-actions">
      <AddToCalendar entry={eventEntry(event)} />
      {course ? <Link className="btn" to={`/training/${event.course}`}>All training courses</Link> : <Link className="btn" to="/activities/calendar">Calendar of activities</Link>}
      {event.trainingRecordId && <TrainingRecordLink key={event.trainingRecordId} id={event.trainingRecordId} />}
      {event.course === 'bmcm' && who.editor && <Link className="btn" to="/training/trainees">Trainee tracker</Link>}
      {event.course === 'bmcm' && (who.member || who.admin) && <a className="btn" href="#trainees">Trainees</a>}
      {who.editor && <button type="button" className="btn" onClick={onEdit}>{event.course ? 'Edit course' : 'Edit event'}</button>}
    </div>
  );
}

function Glance({ event }: { event: CalendarEvent }) {
  const speakers = rowsFromForm(event.speakers).map((r) => String(r.name ?? '').trim()).filter(Boolean);
  const facts: [string, string][] = [['Type', event.kind], ['Speakers', speakers.join(', ')], ['Required to graduate', event.required ? 'Yes' : '']];
  return (
    <section className="aside-card" aria-labelledby="glance-title">
      <h2 id="glance-title">At a glance</h2>
      <dl className="fact-list">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}

// An event's summary card column, like a climb's: when and where, and what to do next.
export default function EventAside({ event, course, who, onEdit }: Props) {
  return (
    <aside className="climb-aside" aria-label="Event summary">
      <div className="aside-card is-primary">
        <p className="aside-tags">
          <span className="aside-tag">{course || event.kind}</span>
          {event.course === 'bmcm' && <span className="aside-tag is-muted">MMS members only</span>}
        </p>
        <p className="aside-when"><strong>{`${dateLabel(event.start, event.end)}, ${(event.end ?? event.start).slice(0, 4)}`}</strong>{event.detail && <span>{event.detail}</span>}</p>
        <Actions event={event} course={course} who={who} onEdit={onEdit} />
      </div>
      <Glance event={event} />
    </aside>
  );
}
