import { isTraining } from '../data/climbs';
import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { dueLabel, type ClimbDetail } from '../data/climbDetail';
import type { MyClimb } from '../data/myClimbs';
import { readClimbsHint, readOfficerHint, readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import AddToCalendar from './AddToCalendar';
import { climbEntry } from '../data/calendar';
import ClimbOfficers from './ClimbOfficers';
import FeeSchedule from './FeeSchedule';
import PrintButton from './PrintButton';
import ShareClimb from './ShareClimb';
import AccountNudge from './AccountNudge';
import { canAskToNotify } from '../data/eventRsvp';
import { CLIMB_FIRST } from '../data/joinLinks';
import { useSignedIn } from '../services/useSignedIn';
import PrivateTrainingFees, { cancelledTrainingNotice } from './PrivateTrainingFees';

const ClimbEditModal = lazy(() => import('./ClimbEditModal')); // admin only: keeps the editor out of the climb page
const ExpensesCard = lazy(() => import('./ExpensesCard')); // committees only
const ClimbContacts = lazy(() => import('./ClimbContacts')); // admins and members: needs the Firebase SDK

const SCHEDULE = '/activities/open-climbs';

function slots(climb: ClimbDetail): string {
  if (climb.slotsLeft === undefined) return '';
  if (climb.slotsLeft <= 0) return 'Full · waitlist';
  return climb.slotsLeft === 1 ? '1 slot left' : `${climb.slotsLeft} slots left`;
}

function stateOf(climb: ClimbDetail): string {
  if (climb.cancelled) return 'Cancelled';
  if (climb.postponed) return 'Postponed';
  if (climb.over) return 'Completed';
  if (climb.status === 'Planned') return 'Dates to follow';
  return climb.status === 'Closed' ? 'Closed' : slots(climb);
}

// Tags that say at a glance what kind of climb this is and whether it can be joined.
function Tags({ climb }: { climb: ClimbDetail }) {
  const live = !climb.over && !climb.cancelled;
  const state = stateOf(climb);
  return (
    <p className="aside-tags">
      <span className={`aside-tag type-${climb.type.toLowerCase()}`}>{climb.type}</span>
      {state && <span className={`aside-tag${live && climb.status === 'Open' ? '' : ' is-muted'}`}>{state}</span>}
    </p>
  );
}

// Already registered: say so, with where it stands, and point at My Climbs instead of offering to register again.
function Registered({ row }: { row: MyClimb }) {
  return (
    <>
      <div className="aside-registered" role="status">
        <strong>You’re registered</strong>
        <span>{[row.statusLabel, row.paymentLabel].filter(Boolean).join(' · ')}</span>
      </div>
      <Link className="btn btn-primary" to="/account/climbs">View in My Climbs</Link>
    </>
  );
}

// Signed in → Register (the form, or Notify me while online registration is off); signed out → how to join,
// plus why a free account helps (back to this climb after sign-up).
function JoinButton({ climb, id }: { climb: ClimbDetail; id: string }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  if (!canAskToNotify(climb)) return null;
  if (signedIn) return <Link className="btn btn-primary" to={`/climbs/${id}/register`}>Register <span aria-hidden="true">→</span></Link>;
  return <><Link className="btn btn-primary" to={CLIMB_FIRST}>How to join this climb <span aria-hidden="true">→</span></Link><AccountNudge back={`/climbs/${id}`} /></>;
}

// Admins and contributors, and officers on a Training record (TCom; session hint, the pages and rules check the real role).
function AdminLinks({ id, title, training }: { id: string; title: string; training: boolean }) {
  const admin = useSyncExternalStore(subscribeSignedInHint, readClimbsHint, () => false);
  const officer = useSyncExternalStore(subscribeSignedInHint, readOfficerHint, () => false);
  const [editing, setEditing] = useState(false);
  if (!admin && !(training && officer)) return null;
  return (
    <>
      <Link className="btn" to={`/admin/climbs/${id}`}>Registrants</Link>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setEditing(true)}>Edit climb</button>
      {editing && <Suspense fallback={<p role="status">Opening the editor…</p>}><ClimbEditModal id={id} title={title} onClose={() => setEditing(false)} /></Suspense>}
    </>
  );
}

// Signed in only (hint): the card itself checks admin or MMS member before reading.
function MemberContacts({ id }: { id: string }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  return signedIn ? <Suspense fallback={null}><ClimbContacts id={id} /></Suspense> : null;
}

function Actions({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: MyClimb | null }) {
  return (
    <div className="aside-actions no-print">
      {registered ? <Registered row={registered} /> : <JoinButton climb={climb} id={id} />}
      {!climb.over && !climb.cancelled && <AddToCalendar entry={climbEntry(climb, window.location.origin)} />}
      <PrintButton />
      <Link className="btn" to={SCHEDULE}>All open climbs</Link>
      <AdminLinks id={id} title={climb.title} training={isTraining(climb)} />
    </div>
  );
}

function Facts({ climb }: { climb: ClimbDetail }) {
  if (!climb.stats.length) return null;
  return (
    <section className="aside-card" aria-labelledby="facts-title">
      <h2 id="facts-title">At a glance</h2>
      <dl className="fact-list">
        {climb.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
      </dl>
      <p className="fee-help"><Link to="/activities/open-climbs/guide">What do difficulty and trail class mean?</Link></p>
    </section>
  );
}

function Fees({ climb }: { climb: ClimbDetail }) {
  return (
    <section className="aside-card" aria-labelledby="fees-title">
      <h2 id="fees-title">Fees</h2>
      {climb.feeItems.length ? <FeeSchedule items={climb.feeItems} /> : <p className="climb-muted">Fees will be posted soon.</p>}
      {!climb.over && <p className="fee-due"><strong>Payment due by:</strong> {climb.paymentDue ? dueLabel(climb.paymentDue) : 'to be announced'}</p>}
      {climb.feeItems.length > 0 && !climb.over && !isTraining(climb) && <p className="fee-help">Not sure if you’re a member or a guest? <Link to="/activities/open-climbs/guide">Read the guide</Link>.</p>}
    </section>
  );
}

function TrainingFees({ climb, id }: { climb: ClimbDetail; id: string }) {
  const who = useSignedIn();
  return (
    <section className="aside-card" aria-labelledby="fees-title">
      <h2 id="fees-title">Fees</h2>
      {climb.cancelled ? <p className="fee-help">{cancelledTrainingNotice}</p> : <PrivateTrainingFees id={id} uid={who.uid}>{(fees) => (
        <>
          <FeeSchedule items={fees} />
          <p className="fee-due"><strong>Payment due by:</strong> {climb.paymentDue ? dueLabel(climb.paymentDue) : 'to be announced'}</p>
        </>
      )}</PrivateTrainingFees>}
    </section>
  );
}

function Requirements({ climb }: { climb: ClimbDetail }) {
  return (
    <section className="aside-card" aria-labelledby="requirements-title">
      <h2 id="requirements-title">Requirements</h2>
      {!climb.requiredDocs.length && <p className="climb-muted">No documents required.</p>}
      <ul className="requirement-list">
        {climb.requiredDocs.map((d) => (
          <li key={d.key}>{d.label}{d.sampleUrl && <> · <a href={d.sampleUrl} target="_blank" rel="noopener noreferrer">Download template</a></>}</li>
        ))}
      </ul>
    </section>
  );
}

// BOT, ExeCom and TCom only; contributors keep the admin page.
function Expenses({ id, training }: { id: string; training: boolean }) {
  return useSignedIn().editor ? <Suspense fallback={null}><ExpensesCard key={id} id={id} store="climbExpenses" training={training} /></Suspense> : null;
}

// The climb's summary card column: what to do, the numbers that matter, the cost and who to ask.
export default function ClimbAside({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: MyClimb | null }) {
  return (
    <aside className="climb-aside" aria-label="Climb summary">
      <div className="aside-card is-primary">
        <Tags climb={climb} />
        <p className="aside-when"><strong>{climb.dates}</strong>{climb.location && <span>{climb.location}</span>}</p>
        <Actions climb={climb} id={id} registered={registered} />
        {climb.poster && <p><a href={climb.poster} target="_blank" rel="noopener noreferrer">View full poster<span className="sr-only"> (opens in new tab)</span></a></p>}
      </div>
      <Facts climb={climb} />
      {isTraining(climb) ? <TrainingFees climb={climb} id={id} /> : <Fees climb={climb} />}
      <Expenses id={id} training={isTraining(climb)} />
      {!climb.over && <Requirements climb={climb} />}
      <ClimbOfficers officers={climb.officers} title={climb.title} dates={climb.dates} />
      <MemberContacts id={id} />
      {!climb.cancelled && <div className="aside-card no-print"><ShareClimb climb={climb} /></div>}
    </aside>
  );
}
