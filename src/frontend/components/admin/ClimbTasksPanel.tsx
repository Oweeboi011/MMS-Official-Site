import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { dayLabel, isOverdue, label, manilaToday, COMMITTEES, STATUSES, type Task } from '../../data/tasks';
import { loadClimbTasks } from '../../services/tasks';
import DataTable from '../DataTable';
import { useAdminList } from './useAdminList';

function dueText(t: Task, today: string): string {
  if (!t.dueDate) return '—';
  return isOverdue(t, today) ? `${dayLabel(t.dueDate, today)} · overdue` : dayLabel(t.dueDate, today);
}

// Unfinished tracker tasks whose Related link is this climb (ADR 0012); each opens on the Tasks page.
export default function ClimbTasksPanel({ climbId }: { climbId: string }) {
  const load = useCallback(() => loadClimbTasks(climbId), [climbId]);
  const { rows, message } = useAdminList(load);
  if (!rows) return message ? <p role="status">{message}</p> : null;
  const today = manilaToday();
  return (
    <details className="register-section" open={rows.length > 0}>
      <summary><strong>Open tasks</strong> · {rows.length}</summary>
      {rows.length === 0 && <p className="climb-muted">No open tasks link to this climb. Pick it under Related link when adding a task.</p>}
      {rows.length > 0 && (
        <DataTable caption="Open tasks linked to this climb" head={['Task', 'Committee', 'Status', 'Owner', 'Due']}>
          {rows.map((t) => (
            <tr key={t.id}>
              <th scope="row"><Link to={`/admin/tasks?task=${t.id}`}>{t.title}</Link></th>
              <td>{label(COMMITTEES, t.committee)}</td>
              <td>{label(STATUSES, t.status)}</td>
              <td>{t.ownerName || 'Unassigned'}</td>
              <td>{dueText(t, today)}</td>
            </tr>
          ))}
        </DataTable>
      )}
      <p><Link to="/admin/tasks">All tasks</Link></p>
    </details>
  );
}
