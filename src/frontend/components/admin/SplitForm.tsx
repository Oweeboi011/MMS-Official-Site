import { useState } from 'react';
import type { AdminReg } from '../../data/adminRegistrations';
import { splitPayment } from '../../services/adminRegistrations';
import ConfirmForm from '../ConfirmForm';
import ModalButton from '../ModalButton';

interface Props { payer: AdminReg; index: number; others: AdminReg[]; actor: string; run: (a: () => Promise<void>) => void; busy: boolean }

function Split({ payer, index, candidates, actor, run, busy, close }: Omit<Props, 'others'> & { candidates: AdminReg[]; close: () => void }) {
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const target = candidates.find((r) => r.id === to);
  const n = Number(amount.replace(/[^0-9.]/g, ''));
  const id = `${payer.id}-${index}`;
  return (
    <ConfirmForm label="Move share" ready={Boolean(target) && Number.isFinite(n) && n > 0} busy={busy} run={run} close={close}
      action={async () => { if (target) await splitPayment(payer, index, [{ reg: target, amount: n }], actor); }}>
      <p>Moves part of this payment from {payer.name} to someone else it also paid for.</p>
      <div className="editor-field"><label htmlFor={`split-to-${id}`}>Split to</label>
        <select id={`split-to-${id}`} value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">Also paid for…</option>
          {candidates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>
      <div className="editor-field"><label htmlFor={`split-amt-${id}`}>Split amount (₱)</label><input id={`split-amt-${id}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
    </ConfirmForm>
  );
}

// #153: move part of this payment onto another registrant it also covered (one at a time).
export default function SplitForm({ others, ...props }: Props) {
  const candidates = others.filter((r) => r.id !== props.payer.id && r.status !== 'cancelled');
  if (!candidates.length) return null;
  return <ModalButton label="Split" title={`Split payment · ${props.payer.name}`} disabled={props.busy} busy={props.busy}>{(close) => <Split {...props} candidates={candidates} close={close} />}</ModalButton>;
}
