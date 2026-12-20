import { parseChecklist, type CheckItem } from '../../data/taskChecklist';
import { myWork, reminderText } from '../../data/taskExtras';
import { STATUSES, isOverdue, type Task } from '../../data/tasks';
import DueNote from './DueNote';

const SHOWN = 6;
const statusLabel = (s: Task['status']) => STATUSES.find(([k]) => k === s)?.[1] ?? s;

// Owners see every open sub-task (to chase them); helpers see only the items assigned to them.
const subTasksFor = (t: Task, uid: string): CheckItem[] =>
  parseChecklist(t.checklist).filter((i) => !i.done && (t.ownerUid === uid || i.assignee?.uid === uid));

function WorkCard({ task, uid, today, onOpen }: { task: Task; uid: string; today: string; onOpen: (t: Task) => void }) {
  const late = isOverdue(task, today);
  const items = subTasksFor(task, uid);
  return (
    <li className="board-card my-work-card">
      <button type="button" className="link-button board-title" aria-label={`Open ${task.title}`} onClick={() => onOpen(task)}>{task.title}</button>
      <span className="board-chips">
        <span className="board-chip">{task.ownerUid === uid ? 'You own it' : 'Your checklist'}</span>
        <span className="board-chip">{statusLabel(task.status)}</span>
        <span className={`board-chip${late ? ' is-late' : ''}`}>{task.dueDate ? `Due ${task.dueDate}` : 'No due date'}{late ? ' · Overdue' : ''}</span>
      </span>
      <DueNote task={task} today={today} />
      {items.length > 0 && (
        <ul className="my-work-items" aria-label={`Open sub-tasks of ${task.title}`}>
          {items.map((i, n) => (
            <li key={n}>{i.text}{i.assignee ? <small className="climb-muted"> · {i.assignee.uid === uid ? 'You' : i.assignee.name}</small> : <small className="climb-muted"> · Unassigned</small>}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

// Top of the Tasksboard: counts and cards for what the signed-in person owns or holds checklist items on.
export default function MyWork({ tasks, uid, today, onOpen, onShowAll }: { tasks: Task[]; uid: string; today: string; onOpen: (t: Task) => void; onShowAll: () => void }) {
  const work = myWork(tasks, uid, today);
  const reminder = reminderText(tasks, uid, today);
  const counts: [string, number][] = [['Open', work.tasks.length], ['Overdue', work.overdue], ['Due in 7 days', work.dueSoon], ['Blocked', work.blocked], ['Checklist items', work.items]];
  return (
    <section className="register-section my-work" aria-label="Assigned to me">
      <h2>Assigned to me</h2>
      {work.tasks.length === 0 ? <p className="climb-muted">Nothing assigned to you right now.</p> : (
        <>
          <dl className="my-work-counts">
            {counts.map(([label, n]) => <div key={label} className={label === 'Overdue' && n ? 'is-late' : ''}><dt>{label}</dt><dd>{n}</dd></div>)}
          </dl>
          {reminder && <p role="status" className="climb-notice">{reminder}</p>}
          <ul className="my-work-cards">
            {work.tasks.slice(0, SHOWN).map((t) => <WorkCard key={t.id} task={t} uid={uid} today={today} onOpen={onOpen} />)}
          </ul>
          <p><button type="button" className="chip" onClick={onShowAll}>Show my tasks{work.tasks.length > SHOWN ? ` (all ${work.tasks.length})` : ''}</button></p>
        </>
      )}
    </section>
  );
}
