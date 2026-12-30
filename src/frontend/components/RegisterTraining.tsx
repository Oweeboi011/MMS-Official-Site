import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ClimbDetail } from '../data/climbDetail';
import { canRegister } from '../data/eventRsvp';
import type { MyClimb } from '../data/myClimbs';

const RegistrationProbe = lazy(() => import('./RegistrationProbe')); // Firebase SDK: signed-in people only

// Already registered: say so, with where it stands, and point at My Climbs instead of offering to register again.
export function Registered({ row }: { row: MyClimb }) {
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

// The register page asks signed-out people to sign in, and checks they are MMS members.
export function RegisterTrainingLink({ id, signedIn }: { id: string; signedIn: boolean }) {
  return <Link className="btn btn-primary" to={`/climbs/${id}/register`}>{signedIn ? 'Register' : 'Sign in to register'} <span aria-hidden="true">→</span></Link>;
}

// On a calendar event's page: registering happens on the Training record it links to.
export default function RegisterTraining({ record, id, uid }: { record: ClimbDetail | null | undefined; id?: string; uid: string | null }) {
  const [row, setRow] = useState<MyClimb | null>(null);
  if (!id || record?.type !== 'Training' || record.cancelled || record.over) return null;
  return (
    <>
      {uid && <Suspense fallback={null}><RegistrationProbe climbId={id} onFound={setRow} /></Suspense>}
      {row && <Registered row={row} />}
      {!row && canRegister(record) && <RegisterTrainingLink id={id} signedIn={Boolean(uid)} />}
    </>
  );
}
