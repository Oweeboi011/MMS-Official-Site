import { useCallback } from 'react';
import type { ClimbDetail } from '../data/climbDetail';
import { climbRegistrations } from '../services/adminRegistrations';
import { useAccount } from '../services/useAccount';
import TransportPanel from './admin/TransportPanel';
import { useAdminList } from './admin/useAdminList';
import { seesPayments } from './PaymentDue';

function Board({ record, id }: { record: ClimbDetail; id: string }) {
  const load = useCallback(() => climbRegistrations(id), [id]);
  const { rows, message, busy, run } = useAdminList(load);
  return (
    <section className="climb-block no-print" aria-label="Transport">
      {rows && <TransportPanel climbId={id} regs={rows} points={record.pickupPoints} run={run} busy={busy} />}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

// The Training record's transport plan on its event page, for those who may read its registrations.
export default function EventTransport({ record }: { record: ClimbDetail }) {
  const state = useAccount();
  return state.status === 'signedIn' && seesPayments(state.account) && record.id ? <Board record={record} id={record.id} /> : null;
}
