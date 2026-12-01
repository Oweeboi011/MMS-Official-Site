import { useState } from 'react';
import { checklistProgress } from '../../data/taskExtras';
import { boardLanes, initials, laneColumns, type GroupBy } from '../../data/taskBoard';
import { COMMITTEES, STATUSES, isOverdue, type Task } from '../../data/tasks';
import DueNote from './DueNote';

const committeeLabel = (key: string) => COMMITTEES.find(([k]) => k === key)?.[1] ?? key;

interface Props {
  tasks: Task[]; groupBy: GroupBy; today: string; busy: boolean; staleOwner: (t: Task) => boolean;
  onEdit: (t: Task) => void; onStatus: (t: Task, status: Task['status']) => void;
}

function Card({ task, today, busy, stale, dragging, onEdit, onStatus, onDragStart, onDragEnd }: {
  task: Task; today: string; busy: boolean; stale: boolean; dragging: boolean;
  onEdit: (t: Task) => void; onStatus: (t: Task, status: Task['status']) => void; onDragStart: () => void; onDragEnd: () => void;
}) {
  const progress = checklistProgress(task.checklist);
  return (
    <li className={`board-card${dragging ? ' is-dragging' : ''}`} draggable={!busy} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <button type="button" className="link-button board-title" onClick={() => onEdit(task)}>{task.title}</button>
      <span className="board-meta">
        <span className="board-avatar" aria-hidden="true">{initials(task.ownerName)}</span>
        {task.ownerName || 'Unassigned'}{stale && <span className="climb-muted"> (no longer in a group)</span>}
      </span>
      <span className="board-meta">{committeeLabel(task.committee)}{progress && <> · Checklist {progress}</>}</span>
      <span className="board-meta">
        {task.dueDate ? `Due ${task.dueDate}` : 'No due date'}
        {isOverdue(task, today) && <> <span className="task-overdue">Overdue</span></>}
        <DueNote task={task} today={today} />
      </span>
      <select aria-label={`Move ${task.title} to`} value={task.status} disabled={busy} onChange={(e) => onStatus(task, e.target.value as Task['status'])}>
        {STATUSES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </li>
  );
}

// Columns are the four statuses. Drag a card to another column, or use its Move select (keyboard and screen readers).
export default function TaskBoard({ tasks, groupBy, today, busy, staleOwner, onEdit, onStatus }: Props) {
  const [dragging, setDragging] = useState<{ task: Task; lane: string } | null>(null);
  const [over, setOver] = useState('');
  // A card moves between status columns within its own lane (a person's lane never changes the owner).
  const drop = (laneKey: string, status: Task['status']) => {
    const drag = dragging;
    setDragging(null);
    setOver('');
    if (drag && drag.lane === laneKey && drag.task.status !== status) onStatus(drag.task, status);
  };
  const lanes = boardLanes(tasks, groupBy);
  const ColumnHeading = groupBy === 'none' ? 'h2' : 'h3'; // the page has an h1 only; columns sit one level below a lane heading
  return (
    <div className="task-board">
      {lanes.map((lane) => (
        <section key={lane.key} className="board-lane" aria-label={lane.label || 'All tasks'}>
          {lane.label && <h2>{lane.label} <span className="climb-muted">({lane.tasks.length})</span></h2>}
          <div className="board-cols">
            {laneColumns(lane.tasks).map((col) => {
              const id = `${lane.key}:${col.status}`;
              return (
                <div
                  key={col.status}
                  className={`board-col${over === id ? ' is-over' : ''}`}
                  data-status={col.status}
                  onDragOver={(e) => { if (dragging) { e.preventDefault(); setOver(id); } }}
                  onDragLeave={() => setOver((o) => (o === id ? '' : o))}
                  onDrop={(e) => { e.preventDefault(); drop(lane.key, col.status); }}
                >
                  <ColumnHeading>{col.label} <span className="climb-muted">({col.tasks.length})</span></ColumnHeading>
                  <ul>
                    {col.tasks.map((t) => (
                      <Card key={t.id} task={t} today={today} busy={busy} stale={staleOwner(t)} dragging={dragging?.task.id === t.id}
                        onEdit={onEdit} onStatus={onStatus} onDragStart={() => setDragging({ task: t, lane: lane.key })} onDragEnd={() => { setDragging(null); setOver(''); }} />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
