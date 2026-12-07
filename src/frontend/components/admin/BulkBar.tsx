import { useState } from 'react';
import type { AdminReg } from '../../data/adminRegistrations';
import { BULK_ACTIONS, bulkPlan, type BulkAction } from '../../data/bulkRegs';
import { applyBulk } from '../../services/adminRegistrations';
import type { Account } from '../../services/auth';
import Modal from '../Modal';

interface Props { selected: AdminReg[]; admin: Account; run: (a: () => Promise<void>) => Promise<boolean>; busy: boolean; onDone: () => void; onClear: () => void }

// #443: one action on every selected registrant, after a dialog that lists each name and change.
export default function BulkBar({ selected, admin, run, busy, onDone, onClear }: Props) {
  const [action, setAction] = useState<BulkAction>('confirmed');
  const [review, setReview] = useState(false);
  const plan = bulkPlan(selected, action);
  const label = BULK_ACTIONS.find(([k]) => k === action)?.[1] ?? '';
  const apply = async () => {
    const ok = await run(() => applyBulk(plan.steps, action, { name: admin.email, uid: admin.uid }));
    setReview(false);
    if (ok) onDone();
  };
  return (
    <div className="admin-filterbar bulk-bar" role="region" aria-label="Bulk actions">
      <strong>{selected.length} selected</strong>
      <div className="editor-field">
        <label htmlFor="bulk-action">Action</label>
        <select id="bulk-action" value={action} onChange={(e) => setAction(e.target.value as BulkAction)}>
          {BULK_ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <div className="filter-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => setReview(true)}>Review {selected.length}…</button>
        <button type="button" className="chip" onClick={onClear}>Clear selection</button>
      </div>
      {review && (
        <Modal title={`${label}: ${plan.steps.length} registration${plan.steps.length === 1 ? '' : 's'}`} onClose={() => setReview(false)}>
          {plan.steps.length ? (
            <ul>{plan.steps.map((s) => <li key={s.reg.id}>{s.reg.name} · {s.reg.title}: {s.change}</li>)}</ul>
          ) : <p>Nothing to change.</p>}
          {plan.skipped.length > 0 && <p className="climb-muted">Unchanged: {plan.skipped.map((r) => r.name).join(', ')}</p>}
          <div className="editor-actions">
            <button type="button" className="btn btn-dark" disabled={busy || !plan.steps.length} onClick={() => void apply()}>{label} {plan.steps.length}</button>
            <button type="button" className="chip" onClick={() => setReview(false)}>Back</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
