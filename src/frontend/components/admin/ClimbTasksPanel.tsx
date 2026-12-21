import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dayLabel, isOverdue, label, manilaToday, COMMITTEES, STATUSES, type Task } from '../../data/tasks';
import { tasksFromTemplate, type TaskTemplate } from '../../data/taskTemplates';
import type { Account } from '../../services/auth';
import { loadClimbTasks, loadTemplates, saveTask } from '../../services/tasks';
import DataTable from '../DataTable';
import { useAdminList } from './useAdminList';

function dueText(t: Task, today: string): string {
  if (!t.dueDate) return '—';
  return isOverdue(t, today) ? `${dayLabel(t.dueDate, today)} · overdue` : dayLabel(t.dueDate, today);
}

type Run = (work: () => Promise<void>) => Promise<boolean>;

// Adds a template's tasks for this climb, each due N days before it starts (ADR 0025).
function FromTemplate({ climbId, start, account, run, busy }: { climbId: string; start: string; account: Account; run: Run; busy: boolean }) {
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [pick, setPick] = useState('');
  useEffect(() => { loadTemplates().then(setTemplates, () => undefined); }, []); // optional: no templates, no picker
  const chosen = templates.find((t) => t.id === pick);
  if (!templates.length) return null;
  const add = (t: TaskTemplate) => run(async () => {
    for (const input of tasksFromTemplate(t, start, `/climbs/${climbId}`)) await saveTask(account, input);
  });
  return (
    <div className="admin-filterbar">
      <div className="editor-field"><label htmlFor="ct-template">Add tasks from a template</label>
        <select id="ct-template" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Pick a template</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.rows.length})</option>)}</select></div>
      <div className="filter-actions"><button type="button" className="btn" disabled={busy || !chosen} onClick={() => { if (chosen) void add(chosen).then(() => setPick('')); }}>Add {chosen?.rows.length ?? ''} tasks</button></div>
      {!start && <p className="climb-muted">No start date yet, so the tasks get no due dates.</p>}
    </div>
  );
}

// Unfinished tracker tasks whose Related link is this climb (ADR 0012); each opens on the Tasks page.
export default function ClimbTasksPanel({ climbId, start, account }: { climbId: string; start: string; account: Account }) {
  const load = useCallback(() => loadClimbTasks(climbId), [climbId]);
  const { rows, message, run, busy } = useAdminList(load);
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
      <FromTemplate climbId={climbId} start={start} account={account} run={run} busy={busy} />
      {message && <p role="status">{message}</p>}
      <p><Link to="/admin/tasks">All tasks</Link></p>
    </details>
  );
}
