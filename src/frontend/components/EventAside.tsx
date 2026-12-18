import { Link } from 'react-router-dom';
import { eventEntry } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { eventOfficers } from '../data/eventPage';
import { feeItemsFromDoc, sessionFees } from '../data/feeModel';
import { rowsFromForm } from '../data/records';
import AddToCalendar from './AddToCalendar';
import ClimbOfficers from './ClimbOfficers';
import FeeSchedule from './FeeSchedule';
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

// ADR 0020: a linked batch record's fee lines tagged with this session, its payment, and (managers) its expenses.
function RecordFees({ id, title, who, own }: { id: string; title: string; who: Who; own: number }) {
  const record = useClimb(id);
  if (record?.type !== 'Training') return own ? null : <p className="fee-help">Fees will be posted soon.</p>;
  const fees = sessionFees(record.feeItems, title);
  const none = own + fees.length === 0;
  return (
    <>
      {fees.length > 0 && <FeeSchedule items={fees} />}
      <p className="fee-help">{none && 'No separate fee for this session. '}Course fees and how to pay: see the training record.</p>
      {who.trainingManager && <Link className="btn" to={`/admin/climbs/${encodeURIComponent(id)}`}>Record session expenses</Link>}
    </>
  );
}

// The session's own fee lines (event editor), then its batch record's.
function TrainingMoney({ event, who }: { event: CalendarEvent; who: Who }) {
  const own = feeItemsFromDoc(rowsFromForm(event.fees));
  return (
    <section className="aside-card" aria-labelledby="event-fees-title">
      <h2 id="event-fees-title">Fees</h2>
      {own.length > 0 && <FeeSchedule items={own} />}
      {event.trainingRecordId
        ? <RecordFees key={event.trainingRecordId} id={event.trainingRecordId} title={event.title} who={who} own={own.length} />
        : own.length === 0 && <p className="fee-help">Fees will be posted soon.</p>}
    </section>
  );
}

// A training hike has climb officers like an open climb, plus its training officers.
function Officers({ event, when }: { event: CalendarEvent; when: string }) {
  const { climb, training } = eventOfficers(event);
  const soon = event.hike ? 'Posted soon by the organizers.' : undefined;
  return (
    <>
      {event.hike && <ClimbOfficers officers={climb} title={event.title} dates={when} empty={soon} />}
      <ClimbOfficers officers={training} title={event.title} dates={when} heading="Training officers" empty={soon} />
    </>
  );
}

// An event's summary card column, like a climb's: when and where, and what to do next.
export default function EventAside({ event, course, who, onEdit }: Props) {
  const when = `${dateLabel(event.start, event.end)}, ${(event.end ?? event.start).slice(0, 4)}`;
  return (
    <aside className="climb-aside" aria-label="Event summary">
      <div className="aside-card is-primary">
        <p className="aside-tags">
          <span className="aside-tag">{course || event.kind}</span>
          {event.course === 'bmcm' && <span className="aside-tag is-muted">MMS members only</span>}
        </p>
        <p className="aside-when"><strong>{when}</strong>{event.detail && <span>{event.detail}</span>}</p>
        <Actions event={event} course={course} who={who} onEdit={onEdit} />
      </div>
      <Glance event={event} />
      {Boolean(event.course) && <TrainingMoney event={event} who={who} />}
      {(event.kind === 'Training' || Boolean(event.course)) && <Officers event={event} when={when} />}
    </aside>
  );
}
