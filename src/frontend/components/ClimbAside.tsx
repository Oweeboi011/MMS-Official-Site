import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import type { ClimbDetail } from '../data/climbDetail';
import type { MyClimb } from '../data/myClimbs';
import { readAdminHint, subscribeSignedInHint } from '../lib/signedInHint';
import { registrationEnabled } from '../services/firebaseEnv';
import AddToCalendar from './AddToCalendar';
import FeeSchedule from './FeeSchedule';
import ShareClimb from './ShareClimb';

const ClimbEditModal = lazy(() => import('./ClimbEditModal')); // admin only: keeps the editor out of the climb page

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
  return <Link className="btn btn-primary" to="/#join">Ask to join this climb <span aria-hidden="true">→</span></Link>;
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

function Actions({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: MyClimb | null }) {
  return (
    <div className="aside-actions">
      {registered ? <Registered row={registered} /> : <JoinButton climb={climb} id={id} />}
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
  if (climb.over || climb.cancelled) return null;
  return (
    <section className="aside-card" aria-labelledby="fees-title">
      <h2 id="fees-title">What it costs</h2>
      {climb.feeItems.length ? <FeeSchedule items={climb.feeItems} /> : <p className="climb-muted">Fees will be posted soon.</p>}
      {climb.feeItems.length > 0 && <p className="fee-help">Not sure if you’re a member or a guest? <Link to="/activities/open-climbs/guide">Read the guide</Link>.</p>}
    </section>
  );
}

function Requirements({ climb }: { climb: ClimbDetail }) {
  if (!climb.requiredDocs.length || climb.over || climb.cancelled) return null;
  return (
    <section className="aside-card" aria-labelledby="requirements-title">
      <h2 id="requirements-title">Required before climb day</h2>
      <ul className="requirement-list">
        {climb.requiredDocs.map((d) => (
          <li key={d.key}>{d.label}{d.sampleUrl && <> · <a href={d.sampleUrl} target="_blank" rel="noopener noreferrer">Download template</a></>}</li>
        ))}
      </ul>
    </section>
  );
}

function Officers({ climb }: { climb: ClimbDetail }) {
  if (!climb.officers.length) return null;
  return (
    <section className="aside-card" aria-labelledby="officers-title">
      <h2 id="officers-title">Climb officers</h2>
      <ul className="officer-list">
        {climb.officers.map((o) => <li key={o.name + o.role}><strong>{o.name}</strong><span>{o.role}</span></li>)}
      </ul>
    </section>
  );
}

// The climb's summary card column: what to do, the numbers that matter, the cost and who to ask.
export default function ClimbAside({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: MyClimb | null }) {
  return (
    <aside className="climb-aside" aria-label="Climb summary">
      <div className="aside-card is-primary">
        <Tags climb={climb} />
        <p className="aside-when"><strong>{climb.dates}</strong>{climb.location && <span>{climb.location}</span>}</p>
        <Actions climb={climb} id={id} registered={registered} />
      </div>
      <Facts climb={climb} />
      <Fees climb={climb} />
      <Requirements climb={climb} />
      <Officers climb={climb} />
      {!climb.cancelled && <div className="aside-card"><ShareClimb climb={climb} /></div>}
    </aside>
  );
}
