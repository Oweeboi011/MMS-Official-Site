import { useState } from 'react';
import { refundedTotal } from '../../data/adminRegistrations';
import { recordRefund, setNoShow } from '../../services/adminRegistrations';
import { linkWalkIn } from '../../services/users';
import EditRegistration from './EditRegistration';
import type { RowProps } from './rowProps';
import { peso } from '../../lib/peso';
import AccountSelect from './AccountSelect';


function Refund({ reg, admin, run, busy }: RowProps) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  if (!open && reg.paid <= 0) return null; // nothing to refund
  if (!open) return <button type="button" className="chip" disabled={busy} onClick={() => setOpen(true)}>Record refund</button>;
  const n = Number(amount.replace(/[^0-9.]/g, ''));
  return (
    <span className="admin-refund">
      <label className="sr-only" htmlFor={`ref-${reg.id}`}>Refund amount for {reg.name}</label>
      <input id={`ref-${reg.id}`} inputMode="decimal" placeholder="₱" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label className="sr-only" htmlFor={`refn-${reg.id}`}>Refund note for {reg.name}</label>
      <input id={`refn-${reg.id}`} placeholder="Note (GCash ref…)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="button" className="chip" disabled={busy || !Number.isFinite(n) || n <= 0} onClick={() => { run(() => recordRefund(reg, n, note, admin.email)); setOpen(false); }}>Save refund</button>
    </span>
  );
}

function LinkWalkIn({ reg, run, busy }: RowProps) {
  const [uid, setUid] = useState('');
  return (
    <span className="admin-refund">
      <AccountSelect id={`link-${reg.id}`} label={`Account to link ${reg.name}`} value={uid} disabled={busy} onChange={setUid} />
      <span>Verify this account belongs to the participant.</span>
      <button type="button" className="chip" disabled={busy || !uid} onClick={() => run(() => linkWalkIn(reg.id, uid))}>Link to account</button>
    </span>
  );
}

// #153: refunds (kept apart from member payments) and no-shows (a flag; status stays confirmed).
export default function RowExtras(props: RowProps) {
  const { reg, admin, run, busy } = props;
  const refunded = refundedTotal(reg);
  return (
    <div className="admin-extras">
      {refunded > 0 && <small>Refunded {peso(refunded)} · </small>}
      <EditRegistration {...props} />
      <Refund {...props} />
      {admin.role === 'admin' && reg.raw.addedByAdmin === true && !reg.raw.userId && <LinkWalkIn {...props} />}
      {reg.status === 'confirmed' && (
        <label className="consent-check">
          <input type="checkbox" checked={reg.raw.noShow === true} disabled={busy} onChange={(e) => run(() => setNoShow(reg, e.target.checked, admin.email))} /> No-show
        </label>
      )}
    </div>
  );
}
