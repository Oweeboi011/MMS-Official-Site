import { useState } from 'react';
import type { Task } from '../../data/tasks';
import type { TaskOwner } from '../../services/tasks';

// Tasks 9: open tasks owned by people who left every group, handed to one person in one go (each save keeps its history).
export default function StaleOwners({ tasks, owners, busy, onReassign }: { tasks: Task[]; owners: TaskOwner[]; busy: boolean; onReassign: (tasks: Task[], to: TaskOwner) => void }) {
  const [to, setTo] = useState('');
  if (!tasks.length) return null;
  const pick = owners.find((o) => o.uid === to);
  const from = [...new Set(tasks.map((t) => t.ownerName || 'Unknown'))].join(', ');
  return (
    <div className="climb-notice" role="note">
      <p>{tasks.length === 1 ? '1 open task belongs' : `${tasks.length} open tasks belong`} to someone no longer in a group ({from}).</p>
      <label htmlFor="stale-to">Reassign to </label>
      <select id="stale-to" value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="">Choose a person…</option>
        {owners.map((o) => <option key={o.uid} value={o.uid}>{o.name}</option>)}
      </select>{' '}
      <button type="button" className="chip" disabled={busy || !pick} onClick={() => pick && onReassign(tasks, pick)}>Reassign {tasks.length}</button>
    </div>
  );
}
