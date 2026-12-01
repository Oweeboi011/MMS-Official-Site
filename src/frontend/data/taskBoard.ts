// Board view of the committee tasks: status columns, optionally one lane per person or committee. Plain data.
import { COMMITTEES, STATUSES, UNASSIGNED, type Task } from './tasks';

export type GroupBy = 'none' | 'owner' | 'committee';
export const GROUPS: readonly (readonly [GroupBy, string])[] = [['none', 'No grouping'], ['owner', 'Person'], ['committee', 'Committee']];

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

export function boardLanes(tasks: Task[], groupBy: GroupBy): Lane[] {
  if (groupBy === 'owner') return ownerLanes(tasks);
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
