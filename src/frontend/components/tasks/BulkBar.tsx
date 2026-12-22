import { useState } from 'react';
import { COMMITTEES, STATUSES, type Task, type TaskInput } from '../../data/tasks';

// Tasks #10: change status or committee of the ticked tasks at once (each save keeps its own history).
export default function BulkBar({ picked, busy, onApply, onClear }: { picked: Task[]; busy: boolean; onApply: (patch: Partial<TaskInput>) => void; onClear: () => void }) {
  const [status, setStatus] = useState('');
  const [committee, setCommittee] = useState('');
  if (!picked.length) return null;
  const patch: Partial<TaskInput> = { ...(status ? { status: status as TaskInput['status'] } : {}), ...(committee ? { committee: committee as TaskInput['committee'] } : {}) };
  return (
    <div className="admin-filterbar bulk-bar" role="group" aria-label="Change the ticked tasks">
      <strong>{picked.length} ticked</strong>
      <div className="editor-field"><label htmlFor="bulk-status">Set status</label>
        <select id="bulk-status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Keep</option>{STATUSES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
      <div className="editor-field"><label htmlFor="bulk-committee">Set committee</label>
        <select id="bulk-committee" value={committee} onChange={(e) => setCommittee(e.target.value)}><option value="">Keep</option>{COMMITTEES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
      <div className="filter-actions">
        <button type="button" className="btn" disabled={busy || !Object.keys(patch).length} onClick={() => onApply(patch)}>Apply to {picked.length}</button>
        <button type="button" className="link-button" onClick={onClear}>Untick all</button>
      </div>
    </div>
  );
}
