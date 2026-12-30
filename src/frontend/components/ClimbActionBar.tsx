import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import type { ClimbDetail } from '../data/climbDetail';
import { canRegister } from '../data/eventRsvp';
import { feeModel } from '../data/feeModel';
import { isTraining } from '../data/climbs';
import { CLIMB_FIRST } from '../data/joinLinks';
import { peso } from '../lib/peso';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';

// Fee and slots in a few words: "₱1,850 · 4 slots left".
function barFacts(climb: ClimbDetail): string {
  const fees = feeModel(climb.feeItems);
  const tba = fees.hasTba ? '+' : ''; // some lines still to be announced
  const fee = fees.hasAmount ? peso(fees.total) + tba : '';
  return [fee, slotsText(climb.slotsLeft)].filter(Boolean).join(' · ');
}

function slotsText(left: number | undefined): string {
  if (left === undefined) return '';
  if (left <= 0) return 'Full · waitlist';
  return left === 1 ? '1 slot left' : `${left} slots left`;
}

// Phones: the climb's next step stays one tap away while reading (CSS hides it on desktop, where the aside is sticky).
export default function ClimbActionBar({ climb, id, registered }: { climb: ClimbDetail; id: string; registered: boolean }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  if (registered || !canRegister(climb)) return null;
  const training = isTraining(climb); // its register page asks signed-out people to sign in
  return (
    <div className="climb-bar no-print" role="region" aria-label="Join this climb">
      <span>{barFacts(climb) || climb.dates}</span>
      {signedIn || training
        ? <Link className="btn btn-primary" to={`/climbs/${id}/register`}>{signedIn ? 'Register' : 'Sign in to register'}</Link>
        : <Link className="btn btn-primary" to={CLIMB_FIRST}>How to join</Link>}
    </div>
  );
}
