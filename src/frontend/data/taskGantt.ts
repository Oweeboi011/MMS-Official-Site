// Gantt chart helpers: a task is a bar from its start to its due day, drawn on a day grid. Plain data, no React.
import type { Task } from './tasks';

export type Scale = 'day' | 'week' | 'month';
export const SCALES: readonly (readonly [Scale, string])[] = [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months']];
// Pixels per day at each scale.
export const PX: Record<Scale, number> = { day: 32, week: 14, month: 5 };

const DAY = 86_400_000;
export const dayNum = (iso: string): number => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
export const isoOf = (n: number): string => new Date(n * DAY).toISOString().slice(0, 10);

// First and last day of a task's bar (both inclusive); a task with one date is a one-day bar; none = not on the chart.
export function spanOf(t: Pick<Task, 'startDate' | 'dueDate'>): { start: number; end: number } | null {
  const a = t.startDate || t.dueDate;
  const b = t.dueDate || t.startDate;
  if (!a || !b) return null;
  const [start, end] = [dayNum(a), dayNum(b)].sort((x, y) => x - y);
  return { start, end };
}

// The days shown: every bar plus today, with a little room each side, and never shorter than minDays.
export function ganttRange(tasks: Task[], today: string, minDays = 42): { from: number; to: number } {
  const t = dayNum(today);
  const spans = tasks.map(spanOf).filter((s): s is { start: number; end: number } => s !== null);
  const from = Math.min(t - 7, ...spans.map((s) => s.start)) - 2;
  const to = Math.max(t + 21, ...spans.map((s) => s.end)) + 2;
  return { from, to: Math.max(to, from + minDays - 1) };
}

export interface MonthSegment { label: string; days: number }
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function monthSegments(from: number, to: number): MonthSegment[] {
  const out: MonthSegment[] = [];
  for (let d = from; d <= to; d += 1) {
    const label = monthName.format(new Date(d * DAY));
    const last = out[out.length - 1];
    if (last?.label === label) last.days += 1;
    else out.push({ label, days: 1 });
  }
  return out;
}

export interface DayCell { day: number; num: number; weekday: string; weekend: boolean; monday: boolean }
const weekdayLetter = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function dayCells(from: number, to: number): DayCell[] {
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const day = from + i;
    const d = new Date(day * DAY);
    const dow = d.getUTCDay();
    return { day, num: d.getUTCDate(), weekday: weekdayLetter[dow], weekend: dow === 0 || dow === 6, monday: dow === 1 };
  });
}

// Which weekday the first day is, counting Monday as 0 (used to line the weekend shading up with the grid).
export const mondayIndex = (day: number): number => (new Date(day * DAY).getUTCDay() + 6) % 7;

// Dragging an edge: the start or the due date moves by `days`; a bar never ends before it starts.
export function resizeDates(t: Pick<Task, 'startDate' | 'dueDate'>, edge: 'start' | 'due', days: number): { startDate: string; dueDate: string } {
  const span = spanOf(t);
  if (!span) return { startDate: t.startDate, dueDate: t.dueDate };
  const start = edge === 'start' ? Math.min(span.start + days, span.end) : span.start;
  const end = edge === 'due' ? Math.max(span.end + days, span.start) : span.end;
  return { startDate: isoOf(start), dueDate: isoOf(end) };
}

// Pixels to whole days.
export const daysFromPx = (dx: number, px: number): number => (px > 0 ? Math.round(dx / px) : 0);

// One line for a lane or project: its overall span, how many tasks are finished, and the share done.
export interface LaneSummary { start: number; end: number; total: number; done: number; percent: number }

export function laneSummary(tasks: Task[]): LaneSummary | null {
  const spans = tasks.map(spanOf).filter((s): s is { start: number; end: number } => s !== null);
  if (!spans.length || !tasks.length) return null;
  const done = tasks.filter((t) => t.status === 'done').length;
  return { start: Math.min(...spans.map((s) => s.start)), end: Math.max(...spans.map((s) => s.end)), total: tasks.length, done, percent: Math.round((done / tasks.length) * 100) };
}
