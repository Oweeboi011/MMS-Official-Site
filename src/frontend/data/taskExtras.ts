// Pure helpers around committee tasks: links in notes, summary counts, date moves, repeats.
import type { Doc } from '../lib/firestoreRest';
import { toClimb } from './climbs';
import type { GroupBy } from './taskBoard';
import { COMMITTEES, PRIORITIES, REPEATS, STATUSES, isOverdue, myOpenTasks, type Task, type TaskInput, type TaskView } from './tasks';
import { formatChecklist, openItemsFor, parseChecklist } from './taskChecklist';

export type Segment = { text: string; href?: string };

// Sentence punctuation after an address is not part of it; a closing ")" is, when the address opened one.
function trimUrlEnd(url: string): string {
  let end = url.length;
  while (end > 0) {
    const c = url[end - 1];
    const unbalanced = c === ')' && url.slice(0, end).split(')').length > url.slice(0, end).split('(').length;
    if (!('.,;:!?'.includes(c) || unbalanced)) break;
    end -= 1;
  }
  return url.slice(0, end);
}

// Only http(s) addresses become links; other schemes (javascript:, ftp:) stay plain text.
export function linkify(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
    const url = trimUrlEnd(m[0]);
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: url, href: url });
    last = m.index + url.length;
  }
  if (last < text.length || out.length === 0) out.push({ text: text.slice(last) });
  return out;
}

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const shift = (date: string, days: number) => (date ? iso(Date.parse(date) + days * DAY) : '');

export const shiftDates = (t: { startDate: string; dueDate: string }, days: number) => ({ startDate: shift(t.startDate, days), dueDate: shift(t.dueDate, days) });

function addMonth(date: string): string {
  if (!date) return '';
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, m, Math.min(d, last)));
}

// A finished repeating task leaves a fresh copy for the next round: same people and checklist, nothing ticked.
export function nextOccurrence(t: TaskInput): TaskInput | null {
  if (t.status !== 'done' || !t.repeat) return null;
  const move = t.repeat === 'weekly' ? (d: string) => shift(d, 7) : addMonth;
  return { ...t, status: 'todo', startDate: move(t.startDate), dueDate: move(t.dueDate), checklist: formatChecklist(parseChecklist(t.checklist).map((i) => ({ ...i, done: false }))) };
}

// Shown under Repeat: what marking the task done will do.
export function repeatNote(t: TaskInput): string {
  if (!t.repeat) return '';
  const next = nextOccurrence({ ...t, status: 'done' });
  return next?.dueDate ? `When marked done, a new copy is made, due ${next.dueDate}; this one stays done.` : 'When marked done, a new copy is made for the next period.';
}

// Overdue unfinished tasks per owner, most first (blank owner = Unassigned).
export function overdueByOwner(tasks: Task[], today: string): [string, number][] {
  const counts = new Map<string, number>();
  for (const t of tasks) if (isOverdue(t, today)) counts.set(t.ownerName || 'Unassigned', (counts.get(t.ownerName || 'Unassigned') ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export interface CommitteeSummary {
  committee: string; label: string; total: number; overdue: number; dueSoon: number; counts: Record<string, number>;
}

// Counts per committee; due soon = unfinished and due within the next 7 days.
export function summaryOf(tasks: Task[], today: string): CommitteeSummary[] {
  const soon = shift(today, 7);
  return COMMITTEES.map(([committee, label]) => {
    const mine = tasks.filter((t) => t.committee === committee);
    return {
      committee, label, total: mine.length,
      overdue: mine.filter((t) => isOverdue(t, today)).length,
      dueSoon: mine.filter((t) => t.dueDate >= today && t.dueDate <= soon && t.status !== 'done').length,
      counts: Object.fromEntries(STATUSES.map(([s]) => [s, mine.filter((t) => t.status === s).length])),
    };
  });
}

const spanDays = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY + 1;

// Where today falls on the timeline, as a percentage; nothing when it is outside the range.
export function todayMarker(from: string, to: string, today: string): number | null {
  if (!from || today < from || today > to) return null;
  return ((Date.parse(today) - Date.parse(from)) / DAY / spanDays(from, to)) * 100;
}

// A drag of dx pixels across a track of the given width, in whole days.
export const dragDays = (dx: number, width: number, from: string, to: string): number =>
  width > 0 ? Math.round((dx / width) * spanDays(from, to)) : 0;

export type TaskMode = 'table' | 'timeline' | 'board';
export interface StoredView { mode: TaskMode; view: TaskView; groupBy: GroupBy }
const MODES: TaskMode[] = ['table', 'timeline', 'board'];
const GROUP_KEYS: GroupBy[] = ['none', 'owner', 'committee', 'project'];
const SORT_KEYS: TaskView['sort'][] = ['due', 'title', 'status', 'committee'];
const text = (v: unknown) => (typeof v === 'string' ? v : '');

// What the tracker remembers per person; anything unexpected falls back to the default view.
export function parseStoredView(raw: string | null, firstMode: TaskMode = 'table'): StoredView {
  const fallback: StoredView = { mode: firstMode, view: { committee: '', status: '', ownerUid: '', sort: 'due' }, groupBy: 'none' };
  try {
    const d = JSON.parse(raw ?? '') as { mode?: unknown; view?: Record<string, unknown>; groupBy?: unknown };
    const sort = SORT_KEYS.find((k) => k === d.view?.sort);
    const mode = MODES.find((m) => m === d.mode);
    if (!mode || !sort) return fallback;
    const groupBy = GROUP_KEYS.find((g) => g === d.groupBy) ?? 'none';
    return { mode, groupBy, view: { committee: text(d.view?.committee), status: text(d.view?.status), ownerUid: text(d.view?.ownerUid), sort } };
  } catch {
    return fallback;
  }
}

export interface ClimbChoice { path: string; label: string; start?: string } // start: ISO day in Manila, for templates

// Climbs the public site lists (isPublic: not draft, not cancelled), newest first, past ones too; docs without an id are left out.
export function climbChoices(docs: Doc[], now: Date): ClimbChoice[] {
  return docs
    .map((d) => toClimb(d, now))
    .filter((c) => c?.id)
    .sort((a, b) => (b?.start?.getTime() ?? 0) - (a?.start?.getTime() ?? 0))
    .map((c) => ({ path: `/climbs/${c?.id}`, label: `${c?.title} (${c?.dates})`, ...(c?.start ? { start: c.start.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }) } : {}) }));
}

const none = (v: string) => v || '(none)';
const labelOf = (options: readonly (readonly [string, string])[], key: string) => options.find(([k]) => k === key)?.[1] ?? key;

type Describe = (a: TaskInput, b: TaskInput) => string;
const moved = (label: string, show: (t: TaskInput) => string): Describe => (a, b) => (show(a) === show(b) ? '' : `${label} ${none(show(a))} → ${none(show(b))}`);
const edited = (text: string, get: (t: TaskInput) => string): Describe => (a, b) => (get(a) === get(b) ? '' : text);

const CHANGES: Describe[] = [
  edited('Title changed', (t) => t.title),
  moved('Committee', (t) => labelOf(COMMITTEES, t.committee)),
  moved('Status', (t) => labelOf(STATUSES, t.status)),
  moved('Priority', (t) => labelOf(PRIORITIES, t.priority)),
  (a, b) => (a.ownerUid === b.ownerUid ? '' : `Owner ${none(a.ownerName)} → ${none(b.ownerName)}`),
  moved('Start', (t) => t.startDate),
  moved('Due', (t) => t.dueDate),
  edited('Notes edited', (t) => t.notes),
  edited('Checklist edited', (t) => t.checklist),
  moved('Repeat', (t) => labelOf(REPEATS, t.repeat)),
  edited('Link changed', (t) => t.link),
];

// One line for the task's history: what changed, in plain words. Long text is only said to have changed.
export const NO_CHANGE = 'Saved with no changes';

export function changeSummary(prev: TaskInput | null, next: TaskInput): string {
  if (!prev) return 'Created';
  const parts = CHANGES.map((describe) => describe(prev, next)).filter(Boolean);
  return parts.length ? parts.join('; ') : NO_CHANGE;
}

const plural = (n: number, word: string) => (n === 1 ? `1 ${word}` : `${n} ${word}s`);

export interface MyWork { tasks: Task[]; overdue: number; dueSoon: number; blocked: number; items: number }

// The signed-in person's unfinished work: tasks they own or hold an open checklist item on (as Profile's My tasks).
export function myWork(tasks: Task[], uid: string, today: string): MyWork {
  const mine = myOpenTasks(tasks, uid);
  return {
    tasks: mine,
    overdue: mine.filter((t) => isOverdue(t, today)).length,
    dueSoon: mine.filter((t) => t.dueDate && t.dueDate >= today && t.dueDate <= shift(today, 7)).length,
    blocked: mine.filter((t) => t.status === 'blocked').length,
    items: mine.reduce((n, t) => n + openItemsFor(t.checklist, uid).length, 0),
  };
}

// An in-app nudge for the signed-in person: their unfinished tasks that are late or due within a week.
export function reminderText(tasks: Task[], uid: string, today: string): string {
  const { overdue: late, dueSoon: soon } = myWork(tasks, uid, today);
  const parts = [late && `${plural(late, 'overdue task')}`, soon && (late ? `${soon} due in the next 7 days` : `${plural(soon, 'task')} due in the next 7 days`)].filter(Boolean);
  return parts.length ? `You have ${parts.join(' and ')}.` : '';
}
