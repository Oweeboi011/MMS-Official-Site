import { useState } from 'react';
import { COMMITTEES, STATUSES, dayLabel, isOverdue, type Task, type TaskInput } from '../../data/tasks';
import BulkBar from './BulkBar';
import DataTable from '../DataTable';
import DueNote from './DueNote';
import TaskDetails from './TaskDetails';

const label = (options: readonly (readonly [string, string])[], key: string) => options.find(([k]) => k === key)?.[1] ?? key;

interface Props {
  tasks: Task[]; today: string; busy: boolean; staleOwner: (t: Task) => boolean;
  onEdit: (t: Task) => void; onDelete: (t: Task) => void; onStatus: (t: Task, status: Task['status']) => void;
  onBulk: (tasks: Task[], patch: Partial<TaskInput>) => void;
}

// Delete is undoable (the page offers Undo for a few seconds), so there is no confirm step here.
export default function TaskTable({ tasks, today, busy, staleOwner, onEdit, onDelete, onStatus, onBulk }: Props) {
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const picked = tasks.filter((t) => ticked.has(t.id));
  const tick = (id: string, on: boolean) => setTicked((s) => {
    const n = new Set(s);
    if (on) n.add(id);
    else n.delete(id);
    return n;
  });
  return (
    <>
    <BulkBar picked={picked} busy={busy} onClear={() => setTicked(new Set())} onApply={(patch) => { onBulk(picked, patch); setTicked(new Set()); }} />
    <DataTable caption="Tasks" className="task-table card-table" head={['Pick', 'Task', 'Committee', 'Status', 'Owner', 'Due', 'Actions']}>
      {tasks.map((t) => (
        <tr key={t.id}>
          <td data-label="Pick"><input type="checkbox" aria-label={`Tick ${t.title}`} checked={ticked.has(t.id)} onChange={(e) => tick(t.id, e.target.checked)} /></td>
          <th scope="row" data-label="Task">{t.title}{t.priority === 'high' && <small className="dupe-tag"> High priority</small>}<TaskDetails task={t} /></th>
          <td data-label="Committee">{label(COMMITTEES, t.committee)}</td>
          <td data-label="Status">
            <select aria-label={`Status of ${t.title}`} value={t.status} disabled={busy} onChange={(e) => onStatus(t, e.target.value as Task['status'])}>
              {STATUSES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
            </select>
          </td>
          <td data-label="Owner">{t.ownerName || 'Unassigned'}{staleOwner(t) && <> <span className="climb-muted">(no longer in a group)</span></>}</td>
          <td data-label="Due">{t.dueDate ? <time dateTime={t.dueDate}>{dayLabel(t.dueDate, today)}</time> : '—'}{isOverdue(t, today) && <> <span className="task-overdue">Overdue</span></>}<DueNote task={t} today={today} /></td>
          <td data-label="Actions">
            <button type="button" className="chip" disabled={busy} onClick={() => onEdit(t)}>Edit</button>
            <button type="button" className="chip" disabled={busy} onClick={() => onDelete(t)}>Delete</button>
          </td>
        </tr>
      ))}
    </DataTable>
    </>
  );
}
