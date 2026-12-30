import { useEffect, useState } from 'react';
import type { ClimbDetail } from '../../data/climbDetail';
import type { Van } from '../../data/climbPrivate';
import { isTraining } from '../../data/climbs';
import type { MyClimb } from '../../data/myClimbs';
import type { FeeItem } from '../../data/registration';
import { asksTravel, RIDE_LABEL, type Travel } from '../../data/travel';
import { loadClimbPrivate } from '../../services/climbPrivate';
import { setMyTravel } from '../../services/registrations';
import TravelQuestion from '../TravelQuestion';

// The van an officer put them in.
function MyVan({ climbId, vanId }: { climbId: string; vanId: string }) {
  const [van, setVan] = useState<Van | null | 'error'>();
  useEffect(() => {
    let live = true;
    loadClimbPrivate(climbId).then((p) => { if (live) setVan(p?.vans.find((v) => v.id === vanId) ?? null); }, () => { if (live) setVan('error'); });
    return () => { live = false; };
  }, [climbId, vanId]);
  if (van === 'error') return <p role="alert">Couldn’t load your van’s details. Reload the page to try again.</p>;
  if (!van) return null;
  const facts = [van.driver && `Driver: ${van.driver}`, van.mobile, van.pickup && `Pickup: ${van.pickup}`, van.time, van.notes].filter(Boolean);
  return <p><strong>{van.name}</strong>{facts.length > 0 && ` · ${facts.join(' · ')}`}</p>;
}

function Ask({ row, fees, onDone }: { row: MyClimb; fees: FeeItem[]; onDone: () => void }) {
  const [value, setValue] = useState<Travel>(row.travel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true);
    setError('');
    try { await setMyTravel(row, fees, value); onDone(); } catch (e) { setError(`Not saved: ${(e as Error).message}`); } finally { setBusy(false); }
  };
  return (
    <>
      <TravelQuestion id={`travel-${row.id}`} fees={fees} value={value} onChange={setValue} disabled={busy} />
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="button" className="btn btn-primary" disabled={busy || !value.ride} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>
    </>
  );
}

const seatsText = ({ seats }: Travel) => (seats ? ` · seats to share: ${seats}` : '');

// Opens until answered. Once a payment is sent for the van, only an officer changes it.
export default function TravelCard({ row, climb, onDone }: { row: MyClimb; climb: ClimbDetail; onDone: () => void }) {
  const fees = isTraining(climb) ? row.trainingFees : climb.feeItems;
  if (climb.over || row.pricingUnavailable || !fees || !asksTravel(isTraining(climb), fees)) return null;
  const { ride } = row.travel;
  const paid = ride === 'van' && Boolean(row.travel.fee) && row.payments.some((p) => p.status !== 'rejected');
  return (
    <details className="card-manage" open={!ride || ride === 'unsure'}>
      <summary>Getting there: {RIDE_LABEL[ride]}{seatsText(row.travel)}</summary>
      {ride === 'van' && row.vanId && <MyVan climbId={row.climbId} vanId={row.vanId} />}
      {paid ? <p className="climb-muted">You’ve sent a payment, so ask an officer to change this.</p> : <Ask row={row} fees={fees} onDone={onDone} />}
    </details>
  );
}
