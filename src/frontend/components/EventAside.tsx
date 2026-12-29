import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventEntry } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { eventOfficers } from '../data/eventPage';
import { feeItemsFromDoc, feeModel, pesoLabel, sessionFees } from '../data/feeModel';
import { rowsFromForm } from '../data/records';
import AddToCalendar from './AddToCalendar';
import ClimbOfficers from './ClimbOfficers';
import FeeSchedule, { FeeList } from './FeeSchedule';
import type { CalendarEvent } from '../lib/monthGrid';
import { useClimb } from '../services/useClimb';
import type { Who } from '../services/useSignedIn';
import PrivateTrainingFees, { cancelledTrainingNotice, trainingFeeNotice } from './PrivateTrainingFees';
import type { ClimbDetail } from '../data/climbDetail';

const ExpensesCard = lazy(() => import('./ExpensesCard')); // committees only

interface Props { event: CalendarEvent; course: string; who: Who; onEdit: () => void }

function TrainingRecordLink({ id, record }: { id: string; record: ClimbDetail | null | undefined }) {
  return record?.type === 'Training' ? <Link className="btn" to={`/climbs/${encodeURIComponent(id)}`}>Training record</Link> : null;
}

// Back to the course, jump to the trainees, edit in place (the editor checks the real rights).
function Actions({ event, course, who, onEdit, record }: Props & { record: ClimbDetail | null | undefined }) {
  return (
    <div className="aside-actions">
      <AddToCalendar entry={eventEntry(event)} />
      {course ? <Link className="btn" to={`/training/${event.course}`}>All training courses</Link> : <Link className="btn" to="/activities/calendar">Calendar of activities</Link>}
      {event.trainingRecordId && <TrainingRecordLink id={event.trainingRecordId} record={record} />}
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
function RecordFees({ id, title, who }: { id: string; title: string; who: Who }) {
  return (
    <>
      <PrivateTrainingFees id={id} uid={who.uid}>{(items) => {
        const fees = sessionFees(items, title);
        return <>
          {fees.length > 0 && <FeeSchedule items={fees} />}
          {fees.length === 0 && <p className="fee-help">No session-specific fee is listed. Check course-wide fees on the linked Training record.</p>}
          <p className="fee-help">Use the linked Training record for enrollment and payment. Only fees recorded there are payable; calendar amounts are informational.</p>
        </>;
      }}</PrivateTrainingFees>
      <p className="fee-help">If fee details are unavailable, contact TCom to confirm the amount and payment method before paying.</p>
    </>
  );
}

// Same table as a climb's fees; totals are labelled as estimates.
function InformationalAmounts({ fees }: { fees: string }) {
  const items = feeItemsFromDoc(rowsFromForm(fees));
  if (!items.length) return null;
  const { required, optional, total, memberTotal, hasTraineesOnly, hasTba, hasAmount } = feeModel(items);
  const tba = hasTba && <small> (excl. TBA items)</small>;
  const guests = items.filter((f) => f.isGuestFee).map((f) => (f.optional ? { ...f, note: ['Optional, only if availed', f.note].filter(Boolean).join(' · ') } : f));
  return (
    <>
      <p className="fee-help">Calendar amounts are estimates, not payable fee totals.</p>
      {required.length > 0 && <FeeList items={required} caption="Estimated fees" />}
      {hasAmount && <p className="fee-total"><span>{hasTraineesOnly ? 'Estimated trainee total' : 'Estimated total'}{tba}</span><strong>{pesoLabel(String(total))}</strong></p>}
      {hasAmount && hasTraineesOnly && <p className="fee-total"><span>Members joining, estimated{tba}</span><strong>{pesoLabel(String(memberTotal))}</strong></p>}
      {optional.length > 0 && <><h3 className="fee-group">Optional, only if availed</h3><FeeList items={optional} caption="Estimated optional fees" /></>}
      {guests.length > 0 && <><h3 className="fee-group">Guests only</h3><FeeList items={guests} caption="Estimated guest fees" /></>}
    </>
  );
}

// Calendar fee lines are informational; enrollment and payment use the linked Training record.
function FeeLines({ event, who, fees, record }: { event: CalendarEvent; who: Who; fees?: string; record: ClimbDetail | null | undefined }) {
  let recordFees = <p className="fee-help">No linked Training record is available. Contact TCom to confirm enrollment and payment before paying.</p>;
  if (event.trainingRecordId) {
    if (record === undefined) recordFees = <><p role="status">Checking linked Training record…</p><p className="fee-help">If the record does not load, contact TCom before paying.</p></>;
    else if (record?.type !== 'Training') recordFees = <p className="fee-help">No published linked Training record is available. Contact TCom to confirm enrollment and payment before paying.</p>;
    else recordFees = <RecordFees id={event.trainingRecordId} title={event.title} who={who} />;
  }
  return (
    <>
      {fees && <InformationalAmounts fees={fees} />}
      {recordFees}
    </>
  );
}

function PublishedFeeLines({ entryId }: { entryId: string }) {
  const [result, setResult] = useState<{ fees: string } | { error: string }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void import('../services/trainingSessionFees').then(({ loadSessionFees }) => loadSessionFees(entryId)).then(
      (fees) => { if (live) setResult({ fees }); },
      (e: unknown) => { if (live) setResult({ error: e instanceof Error ? e.message : 'Request failed.' }); },
    );
    return () => { live = false; };
  }, [entryId, attempt]);
  if (!result) return <p role="status">Loading session fee estimates…</p>;
  if ('error' in result) return <><p role="alert">Could not load session fees: {result.error}</p><button type="button" className="btn" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Retry fees</button><p className="fee-help">Do not pay from calendar estimates. Contact TCom to confirm the amount and payment method before paying.</p></>;
  return <InformationalAmounts fees={result.fees} />;
}

function TrainingMoney({ event, who, record }: { event: CalendarEvent; who: Who; record: ClimbDetail | null | undefined }) {
  let body = <p className="fee-help">{trainingFeeNotice}</p>;
  if (record?.type === 'Training' && record.cancelled) {
    body = <p className="fee-help">{cancelledTrainingNotice}</p>;
  } else if (who.uid) {
    body = event.entryId
      ? <><PublishedFeeLines key={`${who.uid}:${event.entryId}`} entryId={event.entryId} /><FeeLines event={event} who={who} record={record} /></>
      : <FeeLines event={event} who={who} fees={event.fees} record={record} />;
  }
  return (
    <section className="aside-card" aria-labelledby="event-fees-title">
      <h2 id="event-fees-title">Fees</h2>
      {body}
      {who.uid && who.trainingManager && event.trainingRecordId && record?.type === 'Training' && <Link className="btn" to={`/admin/climbs/${encodeURIComponent(event.trainingRecordId)}`}>Record session expenses</Link>}
    </section>
  );
}

// A linked session's costs live on its Training record; every other event keeps its own. Lines entered before linking still show.
function Expenses({ event, record }: { event: CalendarEvent; record: ClimbDetail | null | undefined }) {
  if (event.trainingRecordId && record === undefined) return null;
  const linked = record?.type === 'Training' ? event.trainingRecordId : undefined;
  return (
    <Suspense fallback={null}>
      {linked && <ExpensesCard key={linked} id={linked} store="climbExpenses" session={event.title} />}
      {event.entryId && <ExpensesCard key={event.entryId} id={event.entryId} store="eventExpenses" onlyIfAny={Boolean(linked)} />}
    </Suspense>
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
function EventAsideContent({ event, course, who, onEdit, record }: Props & { record: ClimbDetail | null | undefined }) {
  const when = `${dateLabel(event.start, event.end)}, ${(event.end ?? event.start).slice(0, 4)}`;
  return (
    <aside className="climb-aside" aria-label="Event summary">
      <div className="aside-card is-primary">
        <p className="aside-tags">
          <span className="aside-tag">{course || event.kind}</span>
          {event.course === 'bmcm' && <span className="aside-tag is-muted">MMS members only</span>}
        </p>
        <p className="aside-when"><strong>{when}</strong>{event.detail && <span>{event.detail}</span>}</p>
        <Actions event={event} course={course} who={who} onEdit={onEdit} record={record} />
      </div>
      <Glance event={event} />
      {(event.kind === 'Training' || Boolean(event.course)) && <TrainingMoney event={event} who={who} record={record} />}
      {who.editor && <Expenses event={event} record={record} />}
      {(event.kind === 'Training' || Boolean(event.course)) && <Officers event={event} when={when} />}
    </aside>
  );
}

function EventAsideWithRecord(props: Props & { id: string }) {
  const record = useClimb(props.id);
  return <EventAsideContent {...props} record={record} />;
}

export default function EventAside(props: Props) {
  return props.event.trainingRecordId
    ? <EventAsideWithRecord key={props.event.trainingRecordId} {...props} id={props.event.trainingRecordId} />
    : <EventAsideContent {...props} record={null} />;
}
