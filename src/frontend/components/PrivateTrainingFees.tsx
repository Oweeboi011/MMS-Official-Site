import { useEffect, useState, type ReactNode } from 'react';
import type { FeeItem } from '../data/registration';

type Result = { fees: FeeItem[] } | { error: string; denied: boolean };

export const trainingFeeNotice = 'Training fees are available to eligible trainees and authorized officers. Use the linked Training record to confirm enrollment and payment; if no record is available, contact TCom before paying.';
export const cancelledTrainingNotice = 'This Training record is cancelled. Do not pay. Contact TCom about any payment already made.';

function feeError(err: unknown): Result {
  const denied = Boolean(err && typeof err === 'object' && 'code' in err && err.code === 'permission-denied');
  return { denied, error: err instanceof Error ? err.message : 'Request failed.' };
}

function Schedule({ id, children }: { id: string; children: (fees: FeeItem[]) => ReactNode }) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void import('../services/trainingClimbFees').then(({ loadTrainingFeeItems }) => loadTrainingFeeItems(id)).then(
      (fees) => { if (live) setResult({ fees }); },
      (err: unknown) => { if (live) setResult(feeError(err)); },
    );
    return () => { live = false; };
  }, [id, attempt]);
  if (!result) return <p role="status">Loading Training fees…</p>;
  if ('fees' in result) return <>{children(result.fees)}</>;
  if (result.denied) return <p className="fee-help">{trainingFeeNotice} Contact TCom if you should have access.</p>;
  return <><p role="alert">Couldn’t load Training fees: {result.error}</p><button type="button" className="btn" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Retry fees</button></>;
}

export default function PrivateTrainingFees({ id, uid, children }: { id: string; uid: string | null; children: (fees: FeeItem[]) => ReactNode }) {
  return uid && id ? <Schedule key={`${uid}:${id}`} id={id}>{children}</Schedule> : <p className="fee-help">{trainingFeeNotice}</p>;
}
