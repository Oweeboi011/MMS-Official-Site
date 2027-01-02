import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { eventEntry } from '../data/calendar';
import { dateLabel } from '../data/entryBlocks';
import { eventOfficers } from '../data/eventPage';
import { feeItemsFromDoc, feeModel, pesoLabel, sessionFees } from '../data/feeModel';
import { rowsFromForm } from '../data/records';
import { AdminLinks, MemberContacts, Requirements } from './ClimbAsideCards';
import AddToCalendar from './AddToCalendar';
import ClimbOfficers from './ClimbOfficers';
import PrintButton from './PrintButton';
import RegisterTraining from './RegisterTraining';
import FeeSchedule, { FeeList } from './FeeSchedule';
import { eventPath } from '../data/eventPaths';
import { canRegister } from '../data/eventRsvp';
import { eventPost } from '../data/facebookPost';
import { eventSections } from '../data/facebookSections';
import { SITE_ORIGIN } from '../lib/siteUrl';
import { manilaDay } from '../lib/manila';
import { isPast, type CalendarEvent } from '../lib/monthGrid';
import { refreshEvents } from '../services/publicData';
import { useClimb } from '../services/useClimb';
import type { Who } from '../services/useSignedIn';
import PrivateTrainingFees, { cancelledTrainingNotice, trainingFeeNotice } from './PrivateTrainingFees';
import { dueLabel, type ClimbDetail } from '../data/climbDetail';

const FacebookPost = lazy(() => import('./FacebookPost')); // admins only
const EventExpenses = lazy(() => import('./EventExpenses')); // committees only

interface Props { event: CalendarEvent; course: string; who: Who; onEdit: () => void }

type MaybeRecord = ClimbDetail | null | undefined;

function RecordAdmin({ id, record }: { id?: string; record: MaybeRecord }) {
  return id && record?.type === 'Training' ? <AdminLinks id={id} title={record.title} training editLabel="Edit registration and fees" /> : null;
}

// Back to the course, jump to the trainees, edit in place (the editor checks the real rights).
function Actions({ event, course, who, onEdit, record }: Props & { record: MaybeRecord }) {
  return (
    <div className="aside-actions no-print">
      <RegisterTraining record={record} id={event.trainingRecordId} uid={who.uid} />
      <AddToCalendar entry={eventEntry(event)} />
      <PrintButton />
      {course ? <Link className="btn" to={`/training/${event.course}`}>All training courses</Link> : <Link className="btn" to="/activities/calendar">Calendar of activities</Link>}
      {event.course === 'bmcm' && who.editor && <Link className="btn" to="/training/trainees">Trainee tracker</Link>}
      {event.course === 'bmcm' && (who.member || who.admin) && <a className="btn" href="#trainees">Trainees</a>}
      <RecordAdmin id={event.trainingRecordId} record={record} />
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

// ADR 0020: the linked record's payable fees (whole course, then this session's); its estimates until it has any.
function RecordFees({ id, title, who, record, estimates }: { id: string; title: string; who: Who; record: ClimbDetail; estimates: ReactNode }) {
  return (
    <PrivateTrainingFees id={id} uid={who.uid}>{(items) => {
      const fees = [...items.filter((f) => !f.session), ...sessionFees(items, title)];
      if (!fees.length) return <>{estimates}<p className="fee-help">Payable fees aren’t posted yet. Contact TCom before paying.</p></>;
      return <>
        <FeeSchedule items={fees} />
        <p className="fee-due"><strong>Payment due by:</strong> {record.paymentDue ? dueLabel(record.paymentDue) : 'to be announced'}</p>
        <p className="fee-help">Register first, then pay and upload your receipt in <Link to="/account/climbs">My climbs</Link>.</p>
      </>;
    }}</PrivateTrainingFees>
  );
}

// Same table as a climb's fees; totals are labelled as estimates.
function InformationalAmounts({ fees }: { fees: string }) {
  const items = feeItemsFromDoc(rowsFromForm(fees));
  if (!items.length) return null;
  const { required, optional, total, memberTotal, joiningDiffers, hasTba, hasAmount } = feeModel(items);
  const tba = hasTba && <small> (excl. TBA items)</small>;
  const guests = items.filter((f) => f.isGuestFee).map((f) => (f.optional ? { ...f, note: ['Optional, only if availed', f.note].filter(Boolean).join(' · ') } : f));
  return (
    <>
      <p className="fee-help">Calendar amounts are estimates, not payable fee totals.</p>
      {required.length > 0 && <FeeList items={required} caption="Estimated fees" />}
      {hasAmount && <p className="fee-total"><span>{joiningDiffers ? 'Estimated trainee total' : 'Estimated total'}{tba}</span><strong>{pesoLabel(String(total))}</strong></p>}
      {hasAmount && joiningDiffers && <p className="fee-total"><span>Members joining, estimated{tba}</span><strong>{pesoLabel(String(memberTotal))}</strong></p>}
      {optional.length > 0 && <><h3 className="fee-group">Optional, only if availed</h3><FeeList items={optional} caption="Estimated optional fees" /></>}
      {guests.length > 0 && <><h3 className="fee-group">Guests only</h3><FeeList items={guests} caption="Estimated guest fees" /></>}
    </>
  );
}

// Until an open record is linked, calendar amounts are only estimates.
function Unlinked({ event, record }: { event: CalendarEvent; record: MaybeRecord }) {
  if (!event.trainingRecordId) return <p className="fee-help">No linked Training record is available. Contact TCom to confirm enrollment and payment before paying.</p>;
  if (record === undefined) return <><p role="status">Checking linked Training record…</p><p className="fee-help">If the record does not load, contact TCom before paying.</p></>;
  return <p className="fee-help">No published linked Training record is available. Contact TCom to confirm enrollment and payment before paying.</p>;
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

function FeesBody({ event, who, record }: { event: CalendarEvent; who: Who; record: MaybeRecord }) {
  if (record?.type === 'Training' && record.cancelled) return <p className="fee-help">{cancelledTrainingNotice}</p>;
  if (!who.uid) return <p className="fee-help">{trainingFeeNotice}</p>;
  const estimates = event.entryId ? <PublishedFeeLines key={`${who.uid}:${event.entryId}`} entryId={event.entryId} /> : <InformationalAmounts fees={event.fees ?? ''} />;
  if (event.trainingRecordId && record?.type === 'Training') return <RecordFees id={event.trainingRecordId} title={event.title} who={who} record={record} estimates={estimates} />;
  return <>{estimates}<Unlinked event={event} record={record} /></>;
}

function TrainingMoney({ event, who, record }: { event: CalendarEvent; who: Who; record: MaybeRecord }) {
  return (
    <section className="aside-card" aria-labelledby="event-fees-title">
      <h2 id="event-fees-title">Fees</h2>
      <FeesBody event={event} who={who} record={record} />
      {who.uid && who.trainingManager && !who.editor && event.trainingRecordId && record?.type === 'Training' && <Link className="btn" to={`/admin/climbs/${encodeURIComponent(event.trainingRecordId)}`}>Record session expenses</Link>}
    </section>
  );
}

function Expenses({ event, record }: { event: CalendarEvent; record: MaybeRecord }) {
  if (event.trainingRecordId && record === undefined) return null;
  return <Suspense fallback={null}><EventExpenses entryId={event.entryId} recordId={record?.type === 'Training' ? event.trainingRecordId : undefined} title={event.title} /></Suspense>;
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

function RecordCards({ id, record }: { id?: string; record: MaybeRecord }) {
  if (!id || record?.type !== 'Training') return null;
  return <>{!record.over && !record.cancelled && <Requirements climb={record} />}<MemberContacts id={id} /></>;
}

// Same condition as the page's Register button.
const takesRegistrations = (record: MaybeRecord) => record?.type === 'Training' && canRegister(record);

// Real events, an invitation before and a recap after: never a sample or a cancelled Training.
function GroupPost({ event, when, record }: { event: CalendarEvent; when: string; record: MaybeRecord }) {
  const past = isPast(event, manilaDay(new Date()));
  const refresh = useCallback(() => refreshEvents(event.trainingRecordId), [event.trainingRecordId]);
  if (!event.entryId || event.removed || record?.cancelled) return null;
  if (event.trainingRecordId && (!record || record.postponed)) return null; // loading, failed or moved: nothing sure to announce
  const text = eventPost(event, when, SITE_ORIGIN + eventPath(event), { membersOnly: event.course === 'bmcm' || record?.type === 'Training', past, join: !past && takesRegistrations(record) });
  return <Suspense fallback={null}><FacebookPost key={event.entryId} text={text} sections={eventSections(event, past)} poster={event.poster} refresh={refresh} /></Suspense>;
}

// An event's summary card column, like a climb's: when and where, and what to do next.
function EventAsideContent({ event, course, who, onEdit, record }: Props & { record: MaybeRecord }) {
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
      {who.admin && <GroupPost event={event} when={when} record={record} />}
      <RecordCards id={event.trainingRecordId} record={record} />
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
