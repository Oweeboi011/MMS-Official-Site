// Board view of the committee tasks: status columns, optionally one lane per person or committee. Plain data.
import { COMMITTEES, STATUSES, UNASSIGNED, isStaleDone, searchTasks, viewTasks, type Task, type TaskView } from './tasks';

export type GroupBy = 'none' | 'owner' | 'committee' | 'project';
export const GROUPS: readonly (readonly [GroupBy, string])[] = [['none', 'No grouping'], ['owner', 'Person'], ['committee', 'Committee'], ['project', 'Project']];

export interface Lane { key: string; label: string; tasks: Task[] }
export interface Column { status: Task['status']; label: string; tasks: Task[] }

// Soonest due first; no due date last; then by title.
const byDue = (a: Task, b: Task) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.title.localeCompare(b.title);

const ownerLanes = (tasks: Task[]): Lane[] => {
  const lanes = new Map<string, Lane>();
  for (const t of tasks) {
    const key = t.ownerUid || UNASSIGNED;
    const lane = lanes.get(key) ?? { key, label: t.ownerName || 'Unassigned', tasks: [] };
    lane.tasks.push(t);
    lanes.set(key, lane);
  }
  // Named people A to Z, the unassigned lane last.
  return [...lanes.values()].sort((a, b) => Number(a.key === UNASSIGNED) - Number(b.key === UNASSIGNED) || a.label.localeCompare(b.label));
};

const NO_PROJECT = '__no_project';

// "/climbs/mt-pulag-2026" -> "Climb: Mt pulag 2026"; any other page -> its path. Used when the climb list has no name for it.
export function projectName(link: string): string {
  const m = /^\/climbs\/([^/?#]+)/.exec(link);
  if (!m) return link;
  const words = decodeURIComponent(m[1]).split(/[-_]+/).filter(Boolean).join(' ');
  return `Climb: ${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

// A project is what a task is linked to (a climb or another page); names maps the link to its label.
const projectLanes = (tasks: Task[], names: Record<string, string>): Lane[] => {
  const lanes = new Map<string, Lane>();
  for (const t of tasks) {
    const key = t.link || NO_PROJECT;
    const lane = lanes.get(key) ?? { key, label: t.link ? names[t.link] ?? projectName(t.link) : 'No project', tasks: [] };
    lane.tasks.push(t);
    lanes.set(key, lane);
  }
  const first = (l: Lane) => l.tasks.map((t) => t.startDate || t.dueDate).filter(Boolean).sort()[0] ?? '9999';
  return [...lanes.values()].sort((a, b) => Number(a.key === NO_PROJECT) - Number(b.key === NO_PROJECT) || first(a).localeCompare(first(b)) || a.label.localeCompare(b.label));
};

export function boardLanes(tasks: Task[], groupBy: GroupBy, projects: Record<string, string> = {}): Lane[] {
  if (groupBy === 'owner') return ownerLanes(tasks);
  if (groupBy === 'project') return projectLanes(tasks, projects);
  if (groupBy === 'committee') {
    return COMMITTEES.map(([key, label]) => ({ key, label, tasks: tasks.filter((t) => t.committee === key) })).filter((l) => l.tasks.length);
  }
  return [{ key: 'all', label: '', tasks }];
}

export const laneColumns = (tasks: Task[]): Column[] =>
  STATUSES.map(([status, label]) => ({ status, label, tasks: tasks.filter((t) => t.status === status).sort(byDue) }));

// A steady colour per person for the avatar chip (0-359).
export const hueOf = (key: string): number => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

// What the workspace shows: the filters, then the search, then (board only) without tasks finished long ago.
export function shownTasks(visible: Task[], view: TaskView, q: string, hideOldDone: boolean, nowMs: number): { shown: Task[]; hidden: number } {
  const found = searchTasks(viewTasks(visible, view), q);
  const shown = hideOldDone ? found.filter((t) => !isStaleDone(t, nowMs)) : found;
  return { shown, hidden: found.length - shown.length };
}
