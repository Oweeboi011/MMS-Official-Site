import { useState, type FormEvent, type ReactNode } from 'react';
import { repeatNote, type ClimbChoice } from '../../data/taskExtras';
import { COMMITTEES, PRIORITIES, REPEATS, STATUSES, blankTaskInput, taskInput, validateTask, type Task, type TaskInput } from '../../data/tasks';
import type { TaskOwner } from '../../services/tasks';
import ChecklistEditor from './ChecklistEditor';
import TaskComments from './TaskComments';
import type { Account } from '../../services/auth';
import TaskHistory from './TaskHistory';


// Owner: the chosen committee's members first, then everyone else (any account may own a task); says so when the owner is outside it.
function OwnerField({ choices, committee, ownerUid, onPick }: { choices: TaskOwner[]; committee: TaskInput['committee']; ownerUid: string; onPick: (o: TaskOwner | undefined) => void }) {
  const inside = (o: TaskOwner) => Boolean(o.groups?.includes(committee));
  const label = COMMITTEES.find(([key]) => key === committee)?.[1] ?? committee;
  const picked = choices.find((o) => o.uid === ownerUid);
  const options = (list: TaskOwner[]) => list.map((o) => <option key={o.uid} value={o.uid}>{o.name}</option>);
  const members = choices.filter(inside);
  const others = choices.filter((o) => !inside(o));
  return (
    <div className="editor-field">
      <label htmlFor="tk-owner">Owner</label>
      <select id="tk-owner" value={ownerUid} onChange={(e) => onPick(choices.find((o) => o.uid === e.target.value))}>
        <option value="">Unassigned</option>
        {members.length > 0 && <optgroup label={`${label} members`}>{options(members)}</optgroup>}
        {others.length > 0 && <optgroup label="Other people">{options(others)}</optgroup>}
      </select>
      {picked && !inside(picked) && <p className="climb-muted">{picked.name} is not in {label}.</p>}
      {picked?.canSeeTasks === false && <p className="climb-notice" role="note">{picked.name} can’t open the task tracker yet. Add them to a committee under Committee members so they can see this task.</p>}
    </div>
  );
}

// New or edited task. The owner list is people who hold a group; an owner who left it stays selectable on their old tasks.
function CommentsFor({ task, account }: { task?: Task; account?: Account }) {
  if (!task || !account) return null;
  return <TaskComments key={task.id} taskId={task.id} account={account} />;
}

function DeleteButton({ task, busy, onDelete }: { task?: Task; busy: boolean; onDelete?: (t: Task) => void }) {
  if (!task || !onDelete) return null;
  return <button type="button" className="chip" disabled={busy} onClick={() => onDelete(task)}>Delete task</button>;
}

// The reason sits in the pinned bar: above it, a long checklist scrolls it out of sight. After a failure Save doesn't wait for the list to reload.
function SaveBar({ error, waiting, onCancel, children }: { error: string; waiting: boolean; onCancel: () => void; children: ReactNode }) {
  return (
    <div className="editor-actions">
      {error && <p role="alert" className="field-error">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={waiting}>{waiting ? 'Saving…' : 'Save task'}</button>
      <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      {children}
    </div>
  );
}

export default function TaskForm({ task, initial, owners, climbs, busy, onSave, onCancel, onDelete, account }: {
  task?: Task; initial?: Partial<TaskInput>; owners: TaskOwner[]; climbs: ClimbChoice[]; busy: boolean; onSave: (input: TaskInput, id?: string) => Promise<string>; onCancel: () => void;
  onDelete?: (t: Task) => void; // undoable on the page, so no confirm here
  account?: Account; // shows the comments of a saved task
}) {
  const [v, setV] = useState<TaskInput>(task ? taskInput(task) : { ...blankTaskInput(), ...initial });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<TaskInput>) => setV({ ...v, ...patch });
  const choices = v.ownerUid && !owners.some((o) => o.uid === v.ownerUid) ? [...owners, { uid: v.ownerUid, name: v.ownerName }] : owners;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validateTask(v);
    setError(problem);
    if (problem) return;
    setSaving(true);
    const failed = await onSave(v, task?.id); // why it wasn't saved, or ''
    setSaving(false);
    if (failed) setError(failed);
    else onCancel();
  };
  return (
    <form className="register-form task-form" onSubmit={(e) => void submit(e)} noValidate>
      <div className="editor-field task-full"><label htmlFor="tk-title">Title *</label><input id="tk-title" maxLength={200} value={v.title} onChange={(e) => set({ title: e.target.value })} /></div>
      <div className="editor-field">
        <label htmlFor="tk-committee">Committee *</label>
        <select id="tk-committee" value={v.committee} onChange={(e) => set({ committee: e.target.value as TaskInput['committee'] })}>
          {COMMITTEES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className="editor-field">
        <label htmlFor="tk-status">Status</label>
        <select id="tk-status" value={v.status} onChange={(e) => set({ status: e.target.value as TaskInput['status'] })}>
          {STATUSES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <OwnerField choices={choices} committee={v.committee} ownerUid={v.ownerUid} onPick={(o) => set({ ownerUid: o?.uid ?? '', ownerName: o?.name ?? '' })} />
      <div className="editor-field"><label htmlFor="tk-start">Start</label><input id="tk-start" type="date" value={v.startDate} onChange={(e) => set({ startDate: e.target.value })} /></div>
      <div className="editor-field"><label htmlFor="tk-due">Due</label><input id="tk-due" type="date" value={v.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></div>
      <div className="editor-field task-full"><label htmlFor="tk-notes">Notes</label><textarea id="tk-notes" maxLength={2000} value={v.notes} onChange={(e) => set({ notes: e.target.value })} /></div>
      <ChecklistEditor value={v.checklist} people={owners} onChange={(checklist) => set({ checklist })} />
      <div className="editor-field">
        <label htmlFor="tk-priority">Priority</label>
        <select id="tk-priority" value={v.priority} onChange={(e) => set({ priority: e.target.value as TaskInput['priority'] })}>
          {PRIORITIES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className="editor-field">
        <label htmlFor="tk-repeat">Repeat</label>
        <select id="tk-repeat" value={v.repeat} onChange={(e) => set({ repeat: e.target.value as TaskInput['repeat'] })}>
          {REPEATS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        {v.repeat && <small className="climb-muted">{repeatNote(v)}</small>}
      </div>
      {climbs.length > 0 && (
        <div className="editor-field">
          <label htmlFor="tk-climb">Related climb</label>
          <select id="tk-climb" value={climbs.some((c) => c.path === v.link) ? v.link : ''} onChange={(e) => set({ link: e.target.value })}>
            <option value="">None</option>
            {climbs.map((c) => <option key={c.path} value={c.path}>{c.label}</option>)}
          </select>
        </div>
      )}
      <div className="editor-field task-full"><label htmlFor="tk-link">Related link</label><input id="tk-link" maxLength={300} placeholder="https://… or /activities/open-climbs" value={v.link} onChange={(e) => set({ link: e.target.value })} /></div>
      {task?.updatedByName && <p className="climb-muted">Last changed by {task.updatedByName}.</p>}
      <CommentsFor task={task} account={account} />
      {task && <TaskHistory key={task.id} taskId={task.id} />}
      <SaveBar error={error} waiting={saving || (busy && !error)} onCancel={onCancel}><DeleteButton task={task} busy={busy} onDelete={onDelete} /></SaveBar>
    </form>
  );
}
