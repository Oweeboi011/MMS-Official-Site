import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { boardLanes, type GroupBy } from '../../data/taskBoard';
import { dragDays, parseChecklist, todayMarker } from '../../data/taskExtras';
import { COMMITTEES, STATUSES, isOverdue, timelineOf, type Task } from '../../data/tasks';
import DueNote from './DueNote';

const statusLabel = (key: string) => STATUSES.find(([k]) => k === key)?.[1] ?? key;
const ZOOMS = [1, 2, 4];

function datesText(t: Task): string {
  if (t.startDate && t.dueDate) return `${t.startDate} to ${t.dueDate}`;
  if (t.dueDate) return `Due ${t.dueDate}`;
  return t.startDate ? `Starts ${t.startDate}` : '';
}

function Meta({ task, today, busy, onEdit }: { task: Task; today: string; busy: boolean; onEdit: (t: Task) => void }) {
  const dates = datesText(task);
  return (
    <div className="tl-meta">
      <span className="tl-title">{task.title}</span>
      <span className="climb-muted">{[dates, statusLabel(task.status), task.ownerName].filter(Boolean).join(' · ')}</span>
      {isOverdue(task, today) && <span className="task-overdue">Overdue</span>}
      <DueNote task={task} today={today} />
      <button type="button" className="chip" disabled={busy} aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>Edit</button>
    </div>
  );
}

// Share of the checklist that is ticked (0 when there is none); drawn as a darker fill inside the bar.
function progressOf(task: Task): number {
  const items = parseChecklist(task.checklist);
  return items.length ? Math.round((items.filter((i) => i.done).length / items.length) * 100) : 0;
}

interface BarProps { task: Task; left: number; width: number; from: string; to: string; busy: boolean; trackRef: { current: HTMLDivElement | null }; onMove: (t: Task, days: number) => void }

// Moves with the arrow keys (1 day, Shift = 7) or by dragging; both end in the same date change.
function BarHandle({ task, left, width, from, to, busy, trackRef, onMove }: BarProps) {
  const startX = useRef<number | null>(null);
  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 7 : 1;
    if (e.key === 'ArrowLeft') onMove(task, -step);
    else if (e.key === 'ArrowRight') onMove(task, step);
    else return;
    e.preventDefault();
  };
  const up = (e: PointerEvent) => {
    if (startX.current === null) return;
    const days = dragDays(e.clientX - startX.current, trackRef.current?.getBoundingClientRect().width ?? 0, from, to);
    startX.current = null;
    if (days) onMove(task, days);
  };
  return (
    <span
      className={`tl-bar is-${task.status} is-${task.committee}`} style={{ left: `${left}%`, width: `${width}%`, '--p': progressOf(task) } as CSSProperties}
      role="button" tabIndex={busy ? -1 : 0} aria-disabled={busy} aria-label={`Move ${task.title}: arrow keys change its dates by a day, Shift by a week`}
      data-progress={progressOf(task)}
      onKeyDown={key} onPointerDown={(e) => { startX.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId); }} onPointerUp={up} onPointerCancel={() => { startX.current = null; }}
    />
  );
}

function Legend() {
  return (
    <ul className="tl-legend" aria-label="Legend">
      {STATUSES.map(([key, text]) => <li key={key}><span className={`tl-swatch tl-bar is-${key}`} aria-hidden="true" /> {text}</li>)}
      {COMMITTEES.map(([key, text]) => <li key={key}><span className={`tl-swatch tl-stripe is-${key}`} aria-hidden="true" /> {text} (bar edge)</li>)}
    </ul>
  );
}

// Share of the range (0-100) at which each Monday falls, for the faint weekly grid lines.
function mondays(from: string, to: string): number[] {
  const day = 86_400_000;
  const start = Date.parse(`${from}T00:00:00Z`);
  const total = Math.round((Date.parse(`${to}T00:00:00Z`) - start) / day) + 1;
  return Array.from({ length: total }, (_, i) => i).filter((i) => new Date(start + i * day).getUTCDay() === 1).map((i) => (i / total) * 100);
}

// A Gantt chart: task names stay on the left while the chart scrolls; bars run from start to due on one shared scale,
// with the text beside each bar carrying the same facts for screen readers. Lanes follow Group by (committee or person).
export default function TaskTimeline({ tasks, today, busy, groupBy = 'committee', onEdit, onMove }: {
  tasks: Task[]; today: string; busy: boolean; groupBy?: GroupBy; onEdit: (t: Task) => void; onMove: (t: Task, days: number) => void;
}) {
  const tl = timelineOf(tasks);
  const [zoom, setZoom] = useState(1);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const now = todayMarker(tl.from, tl.to, today);
  const bars = new Map(tl.groups.flatMap((g) => g.bars).map((b) => [b.task.id, b]));
  const lanes = boardLanes(tasks.filter((t) => bars.has(t.id)), groupBy === 'none' ? 'committee' : groupBy);
  return (
    <section className="tl" aria-label="Timeline">
      {tl.from && (
        <p className="climb-muted">
          {tl.from} to {tl.to}{' '}
          <button type="button" className="chip" disabled={zoom === 1} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])}>Zoom out</button>{' '}
          <button type="button" className="chip" disabled={zoom === ZOOMS.at(-1)} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])}>Zoom in</button>
        </p>
      )}
      <Legend />
      <div className="tl-scroll">
        <div className="tl-inner gantt" style={{ width: `${zoom * 100}%` }}>
          {tl.months.length > 0 && (
            <>
              <div className="gantt-head" aria-hidden="true">
                <span className="gantt-corner">Task</span>
                <div className="tl-axis">{tl.months.map((m) => <span key={m.label} style={{ left: `${m.left}%` }}>{m.label}</span>)}</div>
              </div>
              <div className="gantt-grid" aria-hidden="true">
                {mondays(tl.from, tl.to).map((left) => <span key={`w${left}`} className="is-week" style={{ left: `${left}%` }} />)}
                {tl.months.map((m) => <span key={m.label} style={{ left: `${m.left}%` }} />)}
              </div>
            </>
          )}
          {now !== null && <div className="tl-today" style={{ left: `calc(var(--name) + (100% - var(--name)) * ${now / 100})` } as CSSProperties} role="img" aria-label={`Today, ${today}`} />}
          {lanes.map((lane) => (
            <div key={lane.key}>
              <h2 className="gantt-lane">{lane.label}</h2>
              <ul className="tl-rows">
                {lane.tasks.map((task) => {
                  const b = bars.get(task.id);
                  return b && (
                    <li key={task.id} className="tl-row">
                      <Meta task={task} today={today} busy={busy} onEdit={onEdit} />
                      <div className="tl-track" ref={trackRef}><BarHandle task={task} left={b.left} width={b.width} from={tl.from} to={tl.to} busy={busy} trackRef={trackRef} onMove={onMove} /></div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
      {tl.undated.length > 0 && (
        <div>
          <h2>No dates yet</h2>
          <ul className="tl-rows">
            {tl.undated.map((t) => <li key={t.id} className="tl-row is-undated"><Meta task={t} today={today} busy={busy} onEdit={onEdit} /></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
