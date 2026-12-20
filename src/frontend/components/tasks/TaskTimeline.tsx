import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { boardLanes, type GroupBy } from '../../data/taskBoard';
import { dayCells, dayNum, daysFromPx, ganttRange, isoOf, laneSummary, mondayIndex, monthSegments, PX, SCALES, spanOf, type Scale } from '../../data/taskGantt';
import { parseChecklist } from '../../data/taskChecklist';
import { COMMITTEES, STATUSES, isOverdue, type Task } from '../../data/tasks';
import DueNote from './DueNote';

const NAME_WIDTH = 300;
const statusLabel = (key: string) => STATUSES.find(([k]) => k === key)?.[1] ?? key;
type Edge = 'start' | 'due';

function datesText(t: Task): string {
  if (t.startDate && t.dueDate) return `${t.startDate} to ${t.dueDate}`;
  if (t.dueDate) return `Due ${t.dueDate}`;
  return t.startDate ? `Starts ${t.startDate}` : '';
}

function Meta({ task, today, busy, onEdit }: { task: Task; today: string; busy: boolean; onEdit: (t: Task) => void }) {
  const dates = datesText(task);
  return (
    <div className="tl-meta">
      <span className="tl-title" title={task.title}>{task.title}</span>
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

const tooltip = (t: Task) => [t.title, datesText(t), statusLabel(t.status), t.ownerName, progressOf(t) ? `${progressOf(t)}% of the checklist` : ''].filter(Boolean).join(' · ');

interface BarProps {
  task: Task; from: number; px: number; busy: boolean;
  onEdit: (t: Task) => void; onMove: (t: Task, days: number) => void; onResize: (t: Task, edge: Edge, days: number) => void;
}

// Drag the bar to move both dates, drag an edge to change the start or the due date, click to open it. Keyboard: arrows move
// (Shift = a week), Alt + arrows change the due date, Enter opens it. Every path ends in the same date change.
function Bar({ task, from, px, busy, onEdit, onMove, onResize }: BarProps) {
  const span = spanOf(task);
  const press = useRef<{ x: number; mode: 'move' | Edge } | null>(null);
  const [preview, setPreview] = useState(0);
  const [mode, setMode] = useState<'move' | Edge>('move');
  if (!span) return null;
  const days = span.end - span.start + 1;
  // While dragging the bar follows the pointer: whole days, so it snaps to the grid.
  const left = (span.start - from + (mode === 'due' ? 0 : preview)) * px;
  const width = (days + (mode === 'due' ? preview : 0) - (mode === 'start' ? preview : 0)) * px;
  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 7 : 1;
    const dir = { ArrowLeft: -step, ArrowRight: step }[e.key] ?? 0;
    if (dir && e.altKey) onResize(task, 'due', dir);
    else if (dir) onMove(task, dir);
    else if (e.key !== 'Enter') return;
    else onEdit(task);
    e.preventDefault();
  };
  const down = (e: PointerEvent) => {
    const edge = (e.target as HTMLElement).dataset.edge as Edge | undefined;
    press.current = { x: e.clientX, mode: edge ?? 'move' };
    setMode(edge ?? 'move');
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const moveTo = (e: PointerEvent) => { if (press.current) setPreview(daysFromPx(e.clientX - press.current.x, px)); };
  const up = (e: PointerEvent) => {
    const p = press.current;
    press.current = null;
    setPreview(0);
    setMode('move');
    if (!p) return;
    const dx = e.clientX - p.x;
    const moved = daysFromPx(dx, px);
    if (Math.abs(dx) < 4) onEdit(task);
    else if (p.mode === 'move') { if (moved) onMove(task, moved); }
    else if (moved) onResize(task, p.mode, moved);
  };
  return (
    <span
      className={`tl-bar is-${task.status} is-${task.committee}${days === 1 ? ' is-milestone' : ''}`}
      style={{ left: `${left}px`, width: `${Math.max(width, px)}px`, '--p': progressOf(task) } as CSSProperties}
      role="button" tabIndex={busy ? -1 : 0} aria-disabled={busy} title={tooltip(task)} data-progress={progressOf(task)}
      aria-label={`Move ${task.title}: arrow keys change its dates by a day, Shift by a week`}
      onKeyDown={key} onPointerDown={down} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={() => { press.current = null; setPreview(0); setMode('move'); }}
    >
      <span className="tl-handle" data-edge="start" aria-hidden="true" />
      <span className="tl-handle" data-edge="due" aria-hidden="true" />
    </span>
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

interface HeaderProps { from: number; to: number; px: number; scale: Scale }

// Two tiers: months across the top, then day numbers (Days), week starts (Weeks) or nothing (Months).
function Header({ from, to, px, scale }: HeaderProps) {
  return (
    <div className="gantt-head" aria-hidden="true">
      <span className="gantt-corner">Task</span>
      <div className="gh-chart">
        <div className="gh-months">{monthSegments(from, to).map((m, i) => <span key={`${m.label}${i}`} style={{ width: `${m.days * px}px` }}>{m.label}</span>)}</div>
        {scale !== 'month' && (
          <div className="gh-days">
            {dayCells(from, to).map((c) => (
              <span key={c.day} className={c.weekend ? 'is-weekend' : undefined} style={{ width: `${px}px` }}>
                {scale === 'day' ? <>{c.num}<small>{c.weekday}</small></> : (c.monday && c.num)}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// The lane as a whole, like a project's summary bar: first start to last due, filled by the share of tasks done.
function LaneSummaryRow({ tasks, label, from, px }: { tasks: Task[]; label: string; from: number; px: number }) {
  const sum = laneSummary(tasks);
  if (!sum) return null;
  const text = `${label}: ${sum.total} ${sum.total === 1 ? 'task' : 'tasks'}, ${sum.percent}% done, ${isoOf(sum.start)} to ${isoOf(sum.end)}`;
  return (
    <div className="tl-row is-summary">
      <div className="tl-meta"><span className="climb-muted">{sum.done}/{sum.total} done · {sum.percent}%</span></div>
      <div className="tl-track">
        <span className="tl-summary" role="img" aria-label={text} style={{ left: `${(sum.start - from) * px}px`, width: `${(sum.end - sum.start + 1) * px}px`, '--p': sum.percent } as CSSProperties} />
      </div>
    </div>
  );
}

interface Props {
  tasks: Task[]; today: string; busy: boolean; groupBy?: GroupBy; projects?: Record<string, string>;
  onEdit: (t: Task) => void; onMove: (t: Task, days: number) => void; onResize: (t: Task, edge: Edge, days: number) => void;
}

// A Gantt chart: task names stay on the left while the chart scrolls; bars run from start to due on a day grid with a month
// and day header, weekends shaded and today marked. Lanes follow Group by (committee or person). The text beside each bar
// carries the same facts for screen readers.
export default function TaskTimeline({ tasks, today, busy, groupBy = 'committee', projects, onEdit, onMove, onResize }: Props) {
  const [scale, setScale] = useState<Scale>('week');
  const scroller = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const measure = () => setWidth(scroller.current?.clientWidth ?? 0);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const px = PX[scale];
  const dated = tasks.filter((t) => spanOf(t));
  const undated = tasks.filter((t) => !spanOf(t));
  const { from, to } = ganttRange(dated, today, Math.max(42, Math.ceil((width - NAME_WIDTH) / px))); // fill the screen, scroll beyond it
  const total = to - from + 1;
  const lanes = boardLanes(dated, groupBy === 'none' ? 'committee' : groupBy, projects);
  const todayX = (dayNum(today) - from) * px + px / 2;
  const goToday = () => scroller.current?.scrollTo?.({ left: Math.max(0, todayX - 160), behavior: 'smooth' });
  const chart = { '--px': `${px}px`, '--chart': `${total * px}px`, '--name': `${NAME_WIDTH}px` } as CSSProperties;
  const weekend = `repeating-linear-gradient(to right, transparent 0, transparent ${5 * px}px, rgba(16, 26, 36, .06) ${5 * px}px, rgba(16, 26, 36, .06) ${7 * px}px)`;
  return (
    <section className="tl" aria-label="Timeline">
      <div className="tl-controls">
        <span className="tl-scale" role="group" aria-label="Scale">
          {SCALES.map(([key, text]) => <button key={key} type="button" className="chip" aria-pressed={scale === key} onClick={() => setScale(key)}>{text}</button>)}
        </span>
        <button type="button" className="chip" onClick={goToday}>Today</button>
        <Legend />
      </div>
      <div className="tl-scroll" ref={scroller}>
        <div className="tl-inner gantt" style={chart}>
          <Header from={from} to={to} px={px} scale={scale} />
          <div className="gantt-bg" aria-hidden="true" style={scale === 'month' ? undefined : { backgroundImage: weekend, backgroundPosition: `${-mondayIndex(from) * px}px 0` }} />
          <div className="tl-today" style={{ left: `calc(var(--name) + ${todayX}px)` }} role="img" aria-label={`Today, ${today}`} />
          {lanes.map((lane) => (
            <details key={lane.key} className="gantt-laneBox" open>
              <summary><h2 className="gantt-lane">{lane.label}</h2></summary>
              <LaneSummaryRow tasks={lane.tasks} label={lane.label} from={from} px={px} />
              <ul className="tl-rows">
                {lane.tasks.map((task) => (
                  <li key={task.id} className="tl-row">
                    <Meta task={task} today={today} busy={busy} onEdit={onEdit} />
                    <div className="tl-track"><Bar task={task} from={from} px={px} busy={busy} onEdit={onEdit} onMove={onMove} onResize={onResize} /></div>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>
      {undated.length > 0 && (
        <div>
          <h2>No dates yet</h2>
          <ul className="tl-rows">
            {undated.map((t) => <li key={t.id} className="tl-row is-undated"><Meta task={t} today={today} busy={busy} onEdit={onEdit} /></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
