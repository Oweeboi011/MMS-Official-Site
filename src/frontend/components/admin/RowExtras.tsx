import { useState } from 'react';
import { refundableAmount, refundedTotal } from '../../data/adminRegistrations';
import { recordManualPayment, recordRefund, setNoShow } from '../../services/adminRegistrations';
import { linkWalkIn } from '../../services/users';
import EditRegistration from './EditRegistration';
import type { RowProps } from './rowProps';
import { peso } from '../../lib/peso';
import AccountSelect from './AccountSelect';
import AdminDocs from './AdminDocs';
import ConfirmForm from '../ConfirmForm';
import ModalButton from '../ModalButton';

const AMOUNT = /^\d+(?:\.\d{1,2})?$/;

// The page's run() reports failures behind the modal; this keeps the reason in the modal too, then rethrows.
async function shown(setError: (m: string) => void, action: () => Promise<void>) {
  setError('');
  try { await action(); } catch (e) { setError(`Not saved: ${(e as Error).message}`); throw e; }
}

// Cash or a transfer handed to an officer: added to the payment history, verified unless unticked.
function PaymentForm({ reg, admin, run, busy, done }: RowProps & { done: () => void }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [verified, setVerified] = useState(true);
  const [error, setError] = useState('');
  const n = AMOUNT.test(amount.trim()) ? Number(amount) : NaN;
  const ready = Number.isFinite(n) && n > 0;
  return (
    <div className="register-form">
      <p className="climb-muted">Money received outside the app (cash at the jump-off, a bank transfer). Paid so far: {peso(reg.paid)} of {peso(reg.total)}.</p>
      <div className="editor-field"><label htmlFor={`pay-${reg.id}`}>Amount received (₱)</label><input id={`pay-${reg.id}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor={`payn-${reg.id}`}>Note</label><input id={`payn-${reg.id}`} placeholder="Cash at jump-off, bank ref…" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <label className="consent-check"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /> Verified (untick to leave it for review)</label>
      <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={() => run(() => shown(setError, async () => {
        await recordManualPayment(reg, n, note, verified, { name: admin.email, uid: admin.uid });
        done();
      }))}>Save payment</button>
      {error && <p role="alert" className="field-error">{error}</p>}
    </div>
  );
}

function RefundForm({ reg, run, busy, done }: RowProps & { done: () => void }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState<{ payload: string; id: string } | null>(null);
  const [error, setError] = useState('');
  const available = refundableAmount(reg);
  const n = AMOUNT.test(amount.trim()) ? Number(amount) : NaN;
  const payload = JSON.stringify([reg.id, n, note.trim()]);
  const retry = pending?.payload === payload ? pending : null;
  const ready = Number.isFinite(n) && n > 0 && (n <= available || retry !== null);
  return (
    <div className="register-form">
      <p className="climb-muted">Verified amount available to refund: {peso(available)}.</p>
      <div className="editor-field"><label htmlFor={`ref-${reg.id}`}>Refund amount (₱)</label><input id={`ref-${reg.id}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor={`refn-${reg.id}`}>Note</label><input id={`refn-${reg.id}`} placeholder="GCash ref…" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={() => {
        run(() => shown(setError, async () => {
          const request = retry ?? { payload, id: crypto.randomUUID() };
          setPending(request);
          await recordRefund(reg, n, note, request.id);
          setPending(null);
          done();
        }));
      }}>Save refund</button>
      {error && <p role="alert" className="field-error">{error}</p>}
    </div>
  );
}

function LinkWalkIn({ reg, run, busy, close }: RowProps & { close: () => void }) {
  const [uid, setUid] = useState('');
  return (
    <ConfirmForm label="Link account" ready={Boolean(uid)} busy={busy} run={run} action={() => linkWalkIn(reg.id, uid)} close={close}>
      <p>Check that the account belongs to {reg.name}. They will see this registration under My climbs.</p>
      <AccountSelect id={`link-${reg.id}`} label={`Account to link ${reg.name}`} value={uid} disabled={busy} onChange={setUid} />
    </ConfirmForm>
  );
}

// #153: manual payments, refunds (kept apart from member payments) and no-shows (a flag; status stays confirmed).
export default function RowExtras(props: RowProps) {
  const { reg, admin, run, busy } = props;
  const refunded = refundedTotal(reg);
  return (
    <div className="admin-extras">
      {refunded > 0 && <small>Refunded {peso(refunded)} · </small>}
      <EditRegistration {...props} />
      <ModalButton label="Record payment" title={`Record payment · ${reg.name}`} disabled={busy} busy={busy}>{(close) => <PaymentForm {...props} done={close} />}</ModalButton>
      <ModalButton label="Record refund" title={`Record refund · ${reg.name}`} show={refundableAmount(reg) > 0} disabled={busy} busy={busy}>{(close) => <RefundForm {...props} done={close} />}</ModalButton>
      {(reg.uploaded.length > 0 || (props.missing?.length ?? 0) > 0) && <ModalButton label="Documents" title={`Documents · ${reg.name}`} disabled={busy} busy={busy} wide>{() => <AdminDocs {...props} />}</ModalButton>}
      {admin.role === 'admin' && reg.raw.addedByAdmin === true && !reg.raw.userId && <ModalButton label="Link to account" title={`Link to account · ${reg.name}`} disabled={busy} busy={busy}>{(close) => <LinkWalkIn {...props} close={close} />}</ModalButton>}
      {reg.status === 'confirmed' && (
        <label className="consent-check">
          <input type="checkbox" checked={reg.raw.noShow === true} disabled={busy} onChange={(e) => run(() => setNoShow(reg, e.target.checked, admin.email))} /> No-show
        </label>
      )}
    </div>
  );
}
