import { useEffect, useState } from 'react';
import { dueLabel, type ClimbDetail } from '../../data/climbDetail';
import { isTraining } from '../../data/climbs';
import { memberBalance, type MyClimb } from '../../data/myClimbs';
import { myRegistration } from '../../services/registrations';
import PayForm from '../myclimbs/PayForm';

// The fee lines to pay against, or null when there is nothing to pay here yet.
function payable(row: MyClimb | null, climb: ClimbDetail) {
  if (!row || row.pricingUnavailable || row.status === 'waitlisted' || (memberBalance(row) <= 0 && !row.tba)) return null;
  return (isTraining(climb) ? row.trainingFees : climb.feeItems) ?? null;
}

// #793 R4: pay straight after registering, on the same screen; My climbs still works later.
export default function PayNow({ id, climb, uid }: { id: string; climb: ClimbDetail; uid: string }) {
  const [row, setRow] = useState<MyClimb | null | undefined>(undefined);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    let live = true;
    myRegistration(id).then((r) => { if (live) setRow(r); }, () => { if (live) setRow(null); });
    return () => { live = false; };
  }, [id]);
  if (row === undefined) return <p role="status">Loading payment details…</p>;
  if (sent) return <p role="status">Payment sent. Officers will verify it; you’ll see the result on My climbs.</p>;
  const feeItems = payable(row, climb);
  if (!row || !feeItems) return null;
  return (
    <section className="register-section" aria-labelledby="pay-now">
      <h3 id="pay-now">Pay now to hold your slot</h3>
      {climb.paymentDue && <p className="climb-muted">Due by {dueLabel(climb.paymentDue)}. You can also pay later from My climbs.</p>}
      <PayForm row={row} climb={{ ...climb, feeItems }} uid={uid} onDone={() => setSent(true)} />
    </section>
  );
}
