import { useEffect, useState } from 'react';
import { peso } from '../lib/peso';
import type { Due } from '../data/traineeTracker';
import type { Account } from '../services/auth';

// Rules let these read a Training record's registrations; other calendar editors see no payments.
export const seesPayments = (a: Account) => a.role === 'admin' || a.role === 'contributor' || (a.groups ?? []).includes('tcom');

export type Dues = Due[] | 'error' | null; // null: no linked record, no right to see it, or loading

// What each registrant still owes on the linked record (fees are due before the event); attendance is never blocked.
export function usePaymentDues(recordId: string | undefined, account: Account): Dues {
  const [dues, setDues] = useState<Dues>(null);
  const id = recordId && seesPayments(account) ? recordId : '';
  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    import('../services/traineeTracker').then(({ recordDues }) => recordDues(id)).then((d) => { if (live) setDues(d); }, () => { if (live) setDues('error'); });
    return () => { live = false; };
  }, [id]);
  return id ? dues : null;
}

export function PaymentNote({ dues }: { dues: Dues }) {
  if (dues === 'error') return <p role="alert">Could not load payments. Check them on the Training record.</p>;
  return dues && <p className="climb-muted">Fees are due before the event. <strong>Unpaid</strong> includes receipts not yet verified. You can still tick Attended.</p>;
}

export default function PaymentDue({ uid, dues }: { uid: string; dues: Due[] }) {
  if (!uid) return <span className="climb-muted">No account</span>;
  const due = dues.find((d) => d.uid === uid);
  if (!due) return <span className="trainee-badge is-behind">Not registered</span>;
  if (due.waitlisted) return <span className="trainee-badge">Waitlisted</span>;
  if (due.amount > 0) return <span className="trainee-badge is-behind">⚠ {peso(due.amount)} unpaid</span>;
  return due.tba ? <span className="trainee-badge">TBA</span> : <span className="trainee-badge is-done">✓ Settled</span>;
}
