import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { checklistProgress } from '../../data/taskChecklist';
import { NO_PROJECT, boardLanes, laneColumns, type GroupBy, type Lane } from '../../data/taskBoard';
import Avatar from '../Avatar';
import { COMMITTEES, STATUSES, isOverdue, type Task, type TaskInput } from '../../data/tasks';
import DueNote from './DueNote';

const committeeLabel = (key: string) => COMMITTEES.find(([k]) => k === key)?.[1] ?? key;

interface Props {
  tasks: Task[]; groupBy: GroupBy; projects?: Record<string, string>; today: string; busy: boolean; staleOwner: (t: Task) => boolean; selectedId?: string;
  onEdit: (t: Task) => void; onStatus: (t: Task, status: Task['status']) => void; onAdd: (initial: Partial<TaskInput>) => void; onQuickAdd: (input: Partial<TaskInput>) => void;
}

interface CardProps {
  task: Task; today: string; busy: boolean; stale: boolean; dragging: boolean; selected: boolean;
  onEdit: (t: Task) => void; onStatus: (t: Task, status: Task['status']) => void; onDragStart: () => void; onDragEnd: () => void;
}

function Card({ task, today, busy, stale, dragging, selected, onEdit, onStatus, onDragStart, onDragEnd }: CardProps) {
  const progress = checklistProgress(task.checklist);
  const late = isOverdue(task, today);
  return (
    <li className={`board-card${dragging ? ' is-dragging' : ''}${selected ? ' is-selected' : ''}`} draggable={!busy} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <button type="button" className="link-button board-title" onClick={() => onEdit(task)}>{task.title}</button>
      <span className="board-meta">
        {task.ownerName ? <><Avatar uid={task.ownerUid} name={task.ownerName} /> {task.ownerName}</> : <span className="climb-muted">Unassigned</span>}
        {stale && <span className="climb-muted"> (no longer in a group)</span>}
      </span>
      <span className="board-chips">
        <span className="board-chip">{committeeLabel(task.committee)}</span>
        {task.priority === 'high' && <span className="board-chip dupe-tag">High priority</span>}
        {progress && <span className="board-chip">Checklist {progress}</span>}
        <span className={`board-chip${late ? ' is-late' : ''}`}>{task.dueDate ? `Due ${task.dueDate}` : 'No due date'}{late ? ' · Overdue' : ''}</span>
      </span>
      <DueNote task={task} today={today} />
      <select className="board-status" data-status={task.status} aria-label={`Move ${task.title} to`} value={task.status} disabled={busy} onChange={(e) => onStatus(task, e.target.value as Task['status'])}>
        {STATUSES.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </li>
  );
}

// "+ Add task": type a title and press Enter to add it to the column at once; More options opens the full form.
function AddRow({ label, busy, onQuick, onMore }: { label: string; busy: boolean; onQuick: (title: string) => void; onMore: (title: string) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const input = useRef<HTMLInputElement | null>(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  if (!open) return <button type="button" className="board-add" disabled={busy} aria-label={`+ Add task to ${label}`} onClick={() => setOpen(true)}>+ Add task</button>;
  const submit = () => { const t = title.trim(); if (t) { onQuick(t); setTitle(''); } };
  return (
    <form className="board-quick" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input ref={input} aria-label={`Title of the new task in ${label}`} maxLength={200} value={title} placeholder="Task title, Enter to add"
        onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }} />
      <span>
        <button type="submit" className="chip" disabled={busy || !title.trim()}>Add</button>{' '}
        <button type="button" className="link-button" onClick={() => { onMore(title.trim()); setOpen(false); }}>More options</button>{' '}
        <button type="button" className="link-button" onClick={() => setOpen(false)}>Cancel</button>
      </span>
    </form>
  );
}

// A named lane collapses (monday-style group); the single unlabelled lane is just a wrapper.
function LaneBox({ label, count, index, children }: { label: string; count: number; index: number; children: ReactNode }) {
  const style = { '--lane': index % 6 } as CSSProperties;
  if (!label) return <div className="board-lane is-flat">{children}</div>;
  return <details className="board-lane" open style={style}><summary><h2>{label} <span className="climb-muted">({count})</span></h2></summary>{children}</details>;
}

// What "+ Add task" fills in: the column's status, plus the lane's person or committee.
function preset(lane: Lane, groupBy: GroupBy, status: Task['status']): Partial<TaskInput> {
  const first = lane.tasks[0];
  if (groupBy === 'owner' && first?.ownerUid) return { status, ownerUid: first.ownerUid, ownerName: first.ownerName };
  if (groupBy === 'committee') return { status, committee: lane.key as TaskInput['committee'] };
  if (groupBy === 'project' && lane.key !== NO_PROJECT) return { status, link: lane.key };
  return { status };
}

// Columns are the four statuses, lanes are people or committees. Drag a card to another column, or use its Move select
// (keyboard and screen readers). Click a card to edit it.
export default function TaskBoard({ tasks, groupBy, projects, today, busy, staleOwner, selectedId, onEdit, onStatus, onAdd, onQuickAdd }: Props) {
  const [dragging, setDragging] = useState<{ task: Task; lane: string } | null>(null);
  const [over, setOver] = useState('');
  // A card moves between status columns within its own lane (a person's lane never changes the owner).
  const drop = (laneKey: string, status: Task['status']) => {
    const drag = dragging;
    setDragging(null);
    setOver('');
    if (drag && drag.lane === laneKey && drag.task.status !== status) onStatus(drag.task, status);
  };
  const lanes = boardLanes(tasks, groupBy, projects);
  const ColumnHeading = groupBy === 'none' ? 'h2' : 'h3'; // the page has an h1 only; columns sit one level below a lane heading
  return (
    <div className="task-board">
      {lanes.map((lane, i) => (
        <LaneBox key={lane.key} label={lane.label} count={lane.tasks.length} index={i}>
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
                  <ColumnHeading className="board-col-head">{col.label} <span className="board-count">{col.tasks.length}</span></ColumnHeading>
                  <ul>
                    {col.tasks.map((t) => (
                      <Card key={t.id} task={t} today={today} busy={busy} stale={staleOwner(t)} dragging={dragging?.task.id === t.id} selected={selectedId === t.id}
                        onEdit={onEdit} onStatus={onStatus} onDragStart={() => setDragging({ task: t, lane: lane.key })} onDragEnd={() => { setDragging(null); setOver(''); }} />
                    ))}
                  </ul>
                  <AddRow label={col.label} busy={busy} onQuick={(title) => onQuickAdd({ ...preset(lane, groupBy, col.status), title })} onMore={(title) => onAdd({ ...preset(lane, groupBy, col.status), title })} />
                </div>
              );
            })}
          </div>
        </LaneBox>
      ))}
    </div>
  );
}
