import { useCallback, useEffect, useMemo, useState } from 'react';
import AccountTabs from '../components/AccountTabs';
import { useAdminList } from '../components/admin/useAdminList';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import TaskFilters from '../components/tasks/TaskFilters';
import TaskForm from '../components/tasks/TaskForm';
import TaskSummary from '../components/tasks/TaskSummary';
import TaskTable from '../components/tasks/TaskTable';
import TaskBoard from '../components/tasks/TaskBoard';
import TaskTimeline from '../components/tasks/TaskTimeline';
import { useStoredView } from '../components/tasks/useStoredView';
import { useTaskShortcuts } from '../components/tasks/useTaskShortcuts';
import { useUndoDelete } from '../components/tasks/useUndoDelete';
import { GROUPS, type GroupBy } from '../data/taskBoard';
import { climbChoices, reminderText, shiftDates, type ClimbChoice, type TaskMode } from '../data/taskExtras';
import { canUseTasks, manilaToday, taskInput, tasksToCsv, viewTasks, type Task, type TaskView } from '../data/tasks';
import { downloadCsv } from '../lib/download';
import type { Account } from '../services/auth';
import { loadClimbLog } from '../services/publicData';
import { TASK_LIMIT, loadOwners, loadTasks, removeTask, saveTask, type TaskOwner } from '../services/tasks';
import { useAccount } from '../services/useAccount';

interface ResultsProps {
  tasks: Task[]; total: number; mode: TaskMode; groupBy: GroupBy; busy: boolean; staleOwner: (t: Task) => boolean;
  onEdit: (t: Task) => void; onDelete: (t: Task) => void; onStatus: (t: Task, s: Task['status']) => void; onMove: (t: Task, days: number) => void; onClear: () => void;
}

function Results({ tasks, total, mode, groupBy, busy, staleOwner, onEdit, onDelete, onStatus, onMove, onClear }: ResultsProps) {
  if (total === 0) return <p>No tasks yet. Add the first with New task.</p>;
  if (tasks.length === 0) return <p>No tasks match these filters. <button type="button" className="chip" onClick={onClear}>Clear filters</button></p>;
  const today = manilaToday();
  if (mode === 'board') return <TaskBoard tasks={tasks} groupBy={groupBy} today={today} busy={busy} staleOwner={staleOwner} onEdit={onEdit} onStatus={onStatus} />;
  if (mode === 'timeline') return <TaskTimeline tasks={tasks} today={today} busy={busy} onEdit={onEdit} onMove={onMove} />;
  return <TaskTable tasks={tasks} today={today} busy={busy} staleOwner={staleOwner} onEdit={onEdit} onDelete={onDelete} onStatus={onStatus} />;
}

const MODE_LABELS: [TaskMode, string][] = [['table', 'Table'], ['board', 'Board'], ['timeline', 'Timeline']];

function ViewToggle({ mode, groupBy, onMode, onGroup }: { mode: TaskMode; groupBy: GroupBy; onMode: (m: TaskMode) => void; onGroup: (g: GroupBy) => void }) {
  return (
    <div className="trail-tabs" role="group" aria-label="View">
      {MODE_LABELS.map(([m, text]) => (
        <button key={m} type="button" className="chip" aria-pressed={mode === m} onClick={() => onMode(m)}>{text}</button>
      ))}
      {mode === 'board' && (
        <label className="board-group">Group by{' '}
          <select value={groupBy} onChange={(e) => onGroup(e.target.value as GroupBy)}>
            {GROUPS.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

function Tasks({ account }: { account: Account }) {
  const [max, setMax] = useState(TASK_LIMIT);
  const load = useCallback(() => loadTasks(max), [max]);
  const { rows, message, busy, run } = useAdminList(load);
  const [owners, setOwners] = useState<TaskOwner[] | null>(null);
  const [climbs, setClimbs] = useState<ClimbChoice[]>([]);
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [{ mode, view, groupBy }, setStored] = useStoredView(account.uid);
  const undo = useUndoDelete((t) => run(() => removeTask(t)));
  useEffect(() => { void loadOwners().then(setOwners, () => setOwners(null)); }, []);
  useEffect(() => { void loadClimbLog().then((docs) => setClimbs(climbChoices(docs ?? [], new Date())), () => setClimbs([])); }, []);
  const shortcuts = useMemo(() => ({
    n: () => setEditing('new'), t: () => setStored((s) => ({ ...s, mode: 'table' })), b: () => setStored((s) => ({ ...s, mode: 'board' })), l: () => setStored((s) => ({ ...s, mode: 'timeline' })),
  }), [setStored]);
  useTaskShortcuts(!editing, shortcuts);
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  if (editing) {
    return (
      <>
        {message && <p role="status">{message}</p>}
        <TaskForm task={editing === 'new' ? undefined : editing} owners={owners ?? []} climbs={climbs} busy={busy} onCancel={() => setEditing(null)}
          onSave={(input, id) => run(() => saveTask(account, input, id, editing === 'new' ? undefined : editing))} />
      </>
    );
  }
  const visible = rows.filter((t) => t.id !== undo.pending?.id);
  const shown = viewTasks(visible, view);
  const reminder = reminderText(visible, account.uid, manilaToday());
  const set = (patch: Partial<TaskView>) => setStored((s) => ({ ...s, view: { ...s.view, ...patch } }));
  const change = (t: Task, patch: Partial<ReturnType<typeof taskInput>>) => void run(() => saveTask(account, { ...taskInput(t), ...patch }, t.id, t));
  return (
    <>
      <p>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>New task</button>{' '}
        <button type="button" className="btn" disabled={!shown.length} onClick={() => downloadCsv('committee-tasks', tasksToCsv(shown))}>Download CSV ({shown.length})</button>
      </p>
      <p className="climb-muted">Shortcuts: N new task, T table, B board, L timeline.</p>
      {reminder && <p role="status" className="climb-notice">{reminder} <button type="button" className="chip" onClick={() => set({ ownerUid: account.uid, committee: '', status: '' })}>Show my tasks</button></p>}
      <TaskSummary tasks={visible} today={manilaToday()} />
      <ViewToggle mode={mode} groupBy={groupBy} onMode={(m) => setStored((s) => ({ ...s, mode: m }))} onGroup={(g) => setStored((s) => ({ ...s, groupBy: g }))} />
      <TaskFilters view={view} owners={owners ?? []} myUid={account.uid} showSort={mode === 'table'} onChange={set} />
      {message && <p role="status">{message}</p>}
      {undo.pending && <p role="status" className="climb-notice">Deleted “{undo.pending.title}”. <button type="button" className="chip" onClick={undo.undo}>Undo</button></p>}
      <p className="climb-muted">{shown.length} of {visible.length} tasks</p>
      {rows.length >= max && <p className="climb-notice" role="note">Showing the {max} most recently changed tasks. <button type="button" className="chip" onClick={() => setMax(max + TASK_LIMIT)}>Show more tasks</button></p>}
      <Results tasks={shown} total={visible.length} mode={mode} groupBy={groupBy} busy={busy} onEdit={setEditing} onDelete={undo.request} onClear={() => set({ committee: '', status: '', ownerUid: '' })}
        staleOwner={(t) => owners !== null && Boolean(t.ownerUid) && !owners.some((o) => o.uid === t.ownerUid)}
        onStatus={(t, status) => change(t, { status })} onMove={(t, days) => change(t, shiftDates(t, days))} />
    </>
  );
}

// ADR 0012: ExeCom, TCom and BOT members and admins track committee tasks here.
export default function TasksPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') {
    body = canUseTasks({ role: state.account.role, groups: state.account.groups ?? [] })
      ? <Tasks key={state.account.uid} account={state.account} />
      : <p>Your account doesn’t have access to the task tracker. Ask an admin to add you to BOT, ExeCom or TCom.</p>;
  } else if (state.status !== 'loading') body = <><p>Sign in to see the committee tasks.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="Committee tasks" intro="What ExeCom and TCom are working on, and when it is due." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs />{body}</div></section></main>
    </>
  );
}
