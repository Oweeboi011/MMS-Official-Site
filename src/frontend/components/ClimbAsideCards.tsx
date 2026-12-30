// Cards a climb's page shares with the event page of a Training record.
import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import type { ClimbDetail } from '../data/climbDetail';
import { readClimbsHint, readOfficerHint, readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';

const ClimbEditModal = lazy(() => import('./ClimbEditModal')); // admin only: keeps the editor out of the climb page
const ClimbContacts = lazy(() => import('./ClimbContacts')); // admins and members: needs the Firebase SDK

// Admins and contributors, and officers on a Training record (TCom; session hint, the pages and rules check the real role).
export function AdminLinks({ id, title, training, editLabel = 'Edit climb' }: { id: string; title: string; training: boolean; editLabel?: string }) {
  const admin = useSyncExternalStore(subscribeSignedInHint, readClimbsHint, () => false);
  const officer = useSyncExternalStore(subscribeSignedInHint, readOfficerHint, () => false);
  const [editing, setEditing] = useState(false);
  if (!admin && !(training && officer)) return null;
  return (
    <>
      <Link className="btn" to={`/admin/climbs/${id}`}>Registrants</Link>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setEditing(true)}>{editLabel}</button>
      {editing && <Suspense fallback={<p role="status">Opening the editor…</p>}><ClimbEditModal id={id} title={title} onClose={() => setEditing(false)} /></Suspense>}
    </>
  );
}

// Signed in only (hint): the card itself checks admin or MMS member before reading.
export function MemberContacts({ id }: { id: string }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  return signedIn ? <Suspense fallback={null}><ClimbContacts id={id} /></Suspense> : null;
}

export function Requirements({ climb }: { climb: ClimbDetail }) {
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
