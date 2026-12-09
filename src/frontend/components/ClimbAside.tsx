import { isTraining } from '../data/climbs';
import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { dueLabel, type ClimbDetail } from '../data/climbDetail';
import { CLIMB_FIRST } from '../data/joinLinks';
import type { MyClimb } from '../data/myClimbs';
import { readAdminHint, readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import { registrationEnabled } from '../services/firebaseEnv';
import AddToCalendar from './AddToCalendar';
import ClimbOfficers from './ClimbOfficers';
import FeeSchedule from './FeeSchedule';
import ShareClimb from './ShareClimb';
import AccountNudge from './AccountNudge';
import NotifyMe from './NotifyMe';
import { canAskToNotify } from '../data/eventRsvp';

const ClimbEditModal = lazy(() => import('./ClimbEditModal')); // admin only: keeps the editor out of the climb page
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

function JoinButton({ climb, id }: { climb: ClimbDetail; id: string }) {
  if (climb.over || climb.cancelled || climb.status !== 'Open') return null;
  if (registrationEnabled) return <Link className="btn btn-primary" to={`/climbs/${id}/register`}>Register <span aria-hidden="true">→</span></Link>;
  return <Link className="btn btn-primary" to={CLIMB_FIRST}>How to join this climb <span aria-hidden="true">→</span></Link>;
}

// Admins (session hint; the pages check the real role): straight to this climb's registrants or its edit form.
function AdminLinks({ id, title }: { id: string; title: string }) {
  const admin = useSyncExternalStore(subscribeSignedInHint, readAdminHint, () => false);
  const [editing, setEditing] = useState(false);
  if (!admin) return null;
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

// Not registered: signed out → why a free account (back to this climb after); signed in, not open yet → notify me.
function GetReady({ climb, id }: { climb: ClimbDetail; id: string }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  if (!canAskToNotify(climb)) return null;
  if (!signedIn) return <AccountNudge back={`/climbs/${id}`} />;
  return registrationEnabled ? null : <NotifyMe climb={climb} />;
}

function Actions({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: MyClimb | null }) {
  return (
    <div className="aside-actions">
      {registered ? <Registered row={registered} /> : <><JoinButton climb={climb} id={id} /><GetReady climb={climb} id={id} /></>}
      {!climb.over && !climb.cancelled && <AddToCalendar climb={climb} />}
      <Link className="btn" to={SCHEDULE}>All open climbs</Link>
      <AdminLinks id={id} title={climb.title} />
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
      <p className="fee-due"><strong>Payment due by:</strong> {climb.paymentDue ? dueLabel(climb.paymentDue) : 'to be announced'}</p>
      {climb.feeItems.length > 0 && !isTraining(climb) && <p className="fee-help">Not sure if you’re a member or a guest? <Link to="/activities/open-climbs/guide">Read the guide</Link>.</p>}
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

// The climb's summary card column: what to do, the numbers that matter, the cost and who to ask.
export default function ClimbAside({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: MyClimb | null }) {
  return (
    <aside className="climb-aside" aria-label="Climb summary">
      {climb.poster && <a href={climb.poster} target="_blank" rel="noopener noreferrer"><img className="poster-preview" src={climb.poster} alt={`Poster: ${climb.title} (opens in new tab)`} /></a>}
      <div className="aside-card is-primary">
        <Tags climb={climb} />
        <p className="aside-when"><strong>{climb.dates}</strong>{climb.location && <span>{climb.location}</span>}</p>
        <Actions climb={climb} id={id} registered={registered} />
      </div>
      <Facts climb={climb} />
      <Fees climb={climb} />
      <Requirements climb={climb} />
      <ClimbOfficers climb={climb} />
      <MemberContacts id={id} />
      {!climb.cancelled && <div className="aside-card"><ShareClimb climb={climb} /></div>}
    </aside>
  );
}
