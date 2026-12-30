import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GROUPS, shownTasks, type GroupBy } from '../../data/taskBoard';
import { resizeDates } from '../../data/taskGantt';
import { climbChoices, shiftDates, type ClimbChoice, type TaskMode } from '../../data/taskExtras';
import { blankTaskInput, manilaToday, taskInput, tasksToCsv, type Task, type TaskInput, type TaskView } from '../../data/tasks';
import { downloadCsv } from '../../lib/download';
import type { Account } from '../../services/auth';
import { loadClimbLog } from '../../services/publicData';
import { within } from '../../lib/within';
import { TASK_LIMIT, TASK_WAIT_MS, loadAccountOwners, loadOwners, loadTasks, newTaskId, removeTask, saveTask, type TaskOwner } from '../../services/tasks';
import { useAdminList } from '../admin/useAdminList';
import Modal from '../Modal';
import TaskBoard from './TaskBoard';
import MyWork from './MyWork';
import TaskFilters from './TaskFilters';
import TaskForm from './TaskForm';
import TaskSummary from './TaskSummary';
import TaskTable from './TaskTable';
import TaskTimeline from './TaskTimeline';
import { useStoredView } from './useStoredView';
import { useTaskShortcuts } from './useTaskShortcuts';
import { useUndoDelete } from './useUndoDelete';
import StaleOwners from './StaleOwners';
import TaskTemplates from './TaskTemplates';
import { linkedView, viewLink } from '../../data/taskLink';

type Editing = { task?: Task; initial?: Partial<TaskInput> } | null;

interface ResultsProps {
  tasks: Task[]; total: number; mode: TaskMode; groupBy: GroupBy; projects: Record<string, string>; busy: boolean; selectedId?: string; staleOwner: (t: Task) => boolean;
  onEdit: (t: Task) => void; onDelete: (t: Task) => void; onStatus: (t: Task, s: Task['status']) => void; onMove: (t: Task, days: number) => void; onBulk: (tasks: Task[], patch: Partial<TaskInput>) => void;
  onResize: (t: Task, edge: 'start' | 'due', days: number) => void;
  onAdd: (initial: Partial<TaskInput>) => void; onQuickAdd: (input: Partial<TaskInput>) => void; onClear: () => void;
}

function Results({ tasks, total, mode, groupBy, projects, busy, selectedId, staleOwner, onEdit, onDelete, onStatus, onMove, onResize, onAdd, onQuickAdd, onClear, onBulk }: ResultsProps) {
  if (total === 0 && mode !== 'board') return <p>No tasks yet. Add the first with New task.</p>;
  if (tasks.length === 0 && total > 0) return <p>No tasks match these filters. <button type="button" className="chip" onClick={onClear}>Clear filters</button></p>;
  const today = manilaToday();
  if (mode === 'board') return <TaskBoard tasks={tasks} groupBy={groupBy} projects={projects} today={today} busy={busy} staleOwner={staleOwner} selectedId={selectedId} onEdit={onEdit} onStatus={onStatus} onAdd={onAdd} onQuickAdd={onQuickAdd} />;
  if (mode === 'timeline') return <TaskTimeline tasks={tasks} today={today} busy={busy} groupBy={groupBy} projects={projects} onEdit={onEdit} onMove={onMove} onResize={onResize} />;
  return <TaskTable tasks={tasks} today={today} busy={busy} staleOwner={staleOwner} onEdit={onEdit} onDelete={onDelete} onStatus={onStatus} onBulk={onBulk} />;
}

const MODE_LABELS: [TaskMode, string][] = [['table', 'Table'], ['board', 'Board'], ['timeline', 'Timeline']];

function ViewToggle({ mode, groupBy, onMode, onGroup }: { mode: TaskMode; groupBy: GroupBy; onMode: (m: TaskMode) => void; onGroup: (g: GroupBy) => void }) {
  return (
    <div className="trail-tabs" role="group" aria-label="View">
      {MODE_LABELS.map(([m, text]) => (
        <button key={m} type="button" className="chip" aria-pressed={mode === m} onClick={() => onMode(m)}>{text}</button>
      ))}
      {mode !== 'table' && (
        <label className="board-group">Group by{' '}
          <select value={mode === 'timeline' && groupBy === 'none' ? 'committee' : groupBy} onChange={(e) => onGroup(e.target.value as GroupBy)}>
            {GROUPS.filter(([key]) => mode === 'board' || key !== 'none').map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

function Actions({ shown, onNew, onRefresh, onTemplates, onCopyLink }: { shown: Task[]; onNew: () => void; onRefresh: () => void; onTemplates: () => void; onCopyLink: () => void }) {
  return (
    <div className="task-actions">
      <button type="button" className="btn btn-primary" onClick={onNew}>New task</button>
      <button type="button" className="btn" onClick={onTemplates}>Templates</button>
      <button type="button" className="btn" disabled={!shown.length} onClick={() => downloadCsv('committee-tasks', tasksToCsv(shown))}>Download CSV ({shown.length})</button>
      <button type="button" className="chip" onClick={onRefresh}>Refresh</button>
      <button type="button" className="chip" onClick={onCopyLink}>Copy link to this view</button>
    </div>
  );
}

// Keyboard shortcuts mean nothing on a phone or tablet.
function Hints() {
  if (!window.matchMedia?.('(pointer: fine)').matches) return null;
  return <p className="climb-muted">Shortcuts: N new task, T table, B board, L timeline.</p>;
}

interface NoticeProps { message: string; pending: Task | null; onUndo: () => void; shown: number; visible: number; limited: boolean; max: number; onMore: () => void }

function Notices({ message, pending, onUndo, shown, visible, limited, max, onMore }: NoticeProps) {
  return (
    <>
      {message && <p role="status">{message}</p>}
      {pending && <p role="status" className="climb-notice">Deleted “{pending.title}”. <button type="button" className="chip" onClick={onUndo}>Undo</button></p>}
      <p className="climb-muted">{shown} of {visible} tasks</p>
      {limited && <p className="climb-notice" role="note">Showing the {max} most recently changed tasks. <button type="button" className="chip" onClick={onMore}>Show more tasks</button></p>}
    </>
  );
}

function DoneToggle({ show, keep, hidden, onChange }: { show: boolean; keep: boolean; hidden: number; onChange: (v: boolean) => void }) {
  if (!show) return null;
  return <p className="climb-muted"><label><input type="checkbox" checked={keep} onChange={(e) => onChange(e.target.checked)} /> Show tasks done more than 14 days ago ({keep ? 'all shown' : `${hidden} hidden`})</label></p>;
}

// Other officers change tasks too: reload every minute while nobody is editing and the tab is in view (reads cost),
// and once when the tab comes back.
function useAutoRefresh(reload: () => Promise<unknown>, paused: boolean) {
  useEffect(() => {
    if (paused) return undefined;
    const id = window.setInterval(() => { if (!document.hidden) void reload(); }, 60_000);
    const back = () => { if (!document.hidden) void reload(); };
    document.addEventListener('visibilitychange', back);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', back); };
  }, [reload, paused]);
}

// The create/edit form, shown in a modal over the list.
function Editor({ editing, owners, climbs, busy, account, onCancel, onSave, onDelete }: {
  editing: NonNullable<Editing>; owners: TaskOwner[]; climbs: ClimbChoice[]; busy: boolean; account: Account; onCancel: () => void; onSave: (input: TaskInput, id: string | undefined, newId: string) => Promise<string>; onDelete: (t: Task) => void;
}) {
  const [newId] = useState(newTaskId); // one id per open form
  return <TaskForm key={editing.task?.id ?? 'new'} task={editing.task} initial={editing.initial} owners={owners} climbs={climbs} busy={busy} account={account} onCancel={onCancel} onSave={(input, id) => onSave(input, id, newId)} onDelete={onDelete} />;
}

const panelLabel = (editing: NonNullable<Editing>) => (editing.task ? `Edit ${editing.task.title}` : 'New task');
const selectedOf = (editing: Editing) => editing?.task?.id;
const hidesOldDone = (mode: TaskMode, keep: boolean) => mode === 'board' && !keep;

// Someone who has left every group still owns their old tasks; say so on the card.
const isStale = (owners: TaskOwner[] | null, t: Task) => owners !== null && Boolean(t.ownerUid) && !owners.some((o) => o.uid === t.ownerUid);

// ?task=<id> (from Profile's My tasks or the bell) opens that task once the list loads, then leaves the URL clean.
function useOpenFromLink(rows: Task[] | null, open: (t: Task) => void) {
  const [params, setParams] = useSearchParams();
  const id = params.get('task');
  useEffect(() => {
    if (!id || !rows) return;
    const task = rows.find((t) => t.id === id);
    if (task) open(task);
    setParams((p) => { p.delete('task'); return p; }, { replace: true });
  }, [id, rows, open, setParams]);
}

// The page's message sits behind the dialog, so the form gets the reason too ('' = saved and reloaded). A failure shows
// at once, without waiting for the list.
const reasonOf = (run: (a: () => Promise<void>) => Promise<boolean>, action: () => Promise<void>) => new Promise<string>((resolve) => {
  void run(async () => {
    try { await action(); } catch (e) { resolve(`Not saved, but your changes are still here: ${(e as Error).message}`); throw e; }
  }).then(() => resolve(''));
});

// One after another, so each save writes its own history entry in order.
async function saveEach<T>(items: T[], save: (item: T) => Promise<void>): Promise<void> {
  for (const item of items) {
    await save(item);
  }
}

// A shared link (?committee=…&owner=me…) sets the filters once, then the URL is left clean (the view is remembered per person).
function useLinkedFilters(myUid: string, apply: (view: Partial<TaskView>, q: string) => void) {
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const linked = linkedView(params, myUid);
    if (!linked) return;
    apply(linked.view, linked.q);
    setParams((p) => {
      ['committee', 'status', 'owner', 'sort', 'q'].forEach((k) => p.delete(k));
      return p;
    }, { replace: true });
  }, [params, myUid, apply, setParams]);
}

// The tracker itself (ADR 0012), on /admin/tasks: officers get the table and group members as owners, admins the
// board and any account. A task opens in a modal.
export default function TaskWorkspace({ account, scope, firstMode, ownersFrom }: { account: Account; scope: string; firstMode: TaskMode; ownersFrom: 'groups' | 'accounts' }) {
  const [max, setMax] = useState(TASK_LIMIT);
  const opened = useRef(false);
  // The first load may take its time; a later one must not keep Save locked on a stalled connection.
  const load = useCallback(async () => {
    const work = loadTasks(max);
    const list = await (opened.current ? within(work, TASK_WAIT_MS, 'the task list got no answer. Reload the page before editing again.') : work);
    opened.current = true;
    return list;
  }, [max]);
  const { rows, message, busy, run, reload, refresh, quick } = useAdminList(load);
  const [q, setQ] = useState('');
  const [keepDone, setKeepDone] = useState(false);
  const [openedAt] = useState(() => Date.now()); // "done long ago" is judged from when the page opened
  const [owners, setOwners] = useState<TaskOwner[] | null>(null);
  const [climbs, setClimbs] = useState<ClimbChoice[]>([]);
  const [editing, setEditing] = useState<Editing>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [{ mode, view, groupBy }, setStored] = useStoredView(account.uid, scope, firstMode);
  const undo = useUndoDelete((t) => run(() => removeTask(t)));
  useEffect(() => { void (ownersFrom === 'accounts' ? loadAccountOwners : loadOwners)().then(setOwners, () => setOwners(null)); }, [ownersFrom]);
  useEffect(() => { void loadClimbLog().then((docs) => setClimbs(climbChoices(docs ?? [], new Date())), () => setClimbs([])); }, []);
  const shortcuts = useMemo(() => ({
    n: () => setEditing({}), t: () => setStored((s) => ({ ...s, mode: 'table' })), b: () => setStored((s) => ({ ...s, mode: 'board' })), l: () => setStored((s) => ({ ...s, mode: 'timeline' })),
  }), [setStored]);
  useTaskShortcuts(!editing, shortcuts);
  useOpenFromLink(rows, useCallback((t: Task) => setEditing({ task: t }), []));
  useLinkedFilters(account.uid, useCallback((v: Partial<TaskView>, text: string) => { setStored((s) => ({ ...s, view: { ...s.view, ...v } })); setQ(text); }, [setStored]));
  const [copied, setCopied] = useState('');
  useAutoRefresh(refresh, Boolean(editing));
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  const ownerList = owners ?? [];
  const projectNames = Object.fromEntries(climbs.map((c) => [c.path, c.label]));
  const form = editing && <Editor editing={editing} owners={ownerList} climbs={climbs} busy={busy} account={account} onCancel={() => setEditing(null)} onSave={(input, id, newId) => reasonOf(run, () => saveTask(account, input, id, editing.task, newId))}
    onDelete={(t) => { setEditing(null); undo.request(t); }} />;
  const visible = rows.filter((t) => t.id !== undo.pending?.id);
  const { shown, hidden } = shownTasks(visible, view, q, hidesOldDone(mode, keepDone), openedAt);
  const today = manilaToday();
  const set = (patch: Partial<TaskView>) => setStored((s) => ({ ...s, view: { ...s.view, ...patch } }));
  const change = (t: Task, patch: Partial<TaskInput>) =>
    void quick((all) => all.map((r) => (r.id === t.id ? { ...r, ...patch, updatedAt: Date.now() } : r)), () => saveTask(account, { ...taskInput(t), ...patch }, t.id, t));
  return (
    <div className="task-main">
        <MyWork tasks={visible} uid={account.uid} today={today} onOpen={(t) => setEditing({ task: t })} onShowAll={() => set({ ownerUid: account.uid, committee: '', status: '' })} />
        <details className="task-summary" open><summary>Summary by committee</summary><TaskSummary tasks={visible} today={today} /></details>
        <div className="task-toolbar">
          <Actions shown={shown} onNew={() => setEditing({})} onRefresh={() => void reload()} onTemplates={() => setTemplatesOpen(true)}
            onCopyLink={() => void navigator.clipboard.writeText(viewLink(window.location.origin, view, q, account.uid)).then(() => setCopied('Link copied.'), () => setCopied(viewLink(window.location.origin, view, q, account.uid)))} />
          {copied && <span role="status" className="climb-muted">{copied}</span>}
          <ViewToggle mode={mode} groupBy={groupBy} onMode={(m) => setStored((s) => ({ ...s, mode: m }))} onGroup={(g) => setStored((s) => ({ ...s, groupBy: g }))} />
          <TaskFilters view={view} owners={ownerList} myUid={account.uid} showSort={mode === 'table'} q={q} onQ={setQ} onChange={set} />
        </div>
        <StaleOwners tasks={visible.filter((t) => t.status !== 'done' && isStale(owners, t))} owners={ownerList} busy={busy}
          onReassign={(list, to) => void run(() => saveEach(list, (t) => saveTask(account, { ...taskInput(t), ownerUid: to.uid, ownerName: to.name }, t.id, t)))} />
        <Hints />
        <DoneToggle show={mode === 'board' && (hidden > 0 || keepDone)} keep={keepDone} hidden={hidden} onChange={setKeepDone} />
        <Notices message={message} pending={undo.pending} onUndo={undo.undo} shown={shown.length} visible={visible.length} limited={rows.length >= max} max={max} onMore={() => setMax(max + TASK_LIMIT)} />
        <Results tasks={shown} total={visible.length} mode={mode} groupBy={groupBy} projects={projectNames} busy={busy} selectedId={selectedOf(editing)} onEdit={(t) => setEditing({ task: t })} onDelete={undo.request}
          onAdd={(initial) => setEditing({ initial })} onQuickAdd={(input) => void run(() => saveTask(account, { ...blankTaskInput(), ...input }))} onClear={() => set({ committee: '', status: '', ownerUid: '' })}
          staleOwner={(t) => isStale(owners, t)}
          onBulk={(list, patch) => void run(() => saveEach(list, (t) => saveTask(account, { ...taskInput(t), ...patch }, t.id, t)))}
          onStatus={(t, status) => change(t, { status })} onMove={(t, days) => change(t, shiftDates(t, days))} onResize={(t, edge, days) => change(t, resizeDates(t, edge, days))} />
      {editing && <Modal title={panelLabel(editing)} onClose={() => setEditing(null)} wide>{form}</Modal>}
      {templatesOpen && <Modal title="Task templates" onClose={() => setTemplatesOpen(false)} wide>
        <TaskTemplates account={account} climbs={climbs} busy={busy} run={run}
          onAdd={(inputs) => { setTemplatesOpen(false); void run(() => saveEach(inputs, (input) => saveTask(account, input))); }} />
      </Modal>}
    </div>
  );
}
