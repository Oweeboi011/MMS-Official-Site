// Members directory view state (Members #4, #6): sort order, and search plus filters kept in the URL so a view can be shared.
import type { DirectoryView, FullRow } from './memberDirectory';

export const DIRECTORY_SORTS = [['name', 'Name'], ['batch', 'Batch, newest first'], ['climbs', 'Most climbs joined'], ['recent', 'Most recent climb']] as const;
export type DirectorySort = (typeof DIRECTORY_SORTS)[number][0];
const batchYear = (r: FullRow) => Number(r.batch) || 0;
const lastAt = (r: FullRow) => r.joined[0]?.at ?? 0;
const SORTERS: Record<DirectorySort, (a: FullRow, b: FullRow) => number> = {
  name: () => 0, // rows already come sorted by name
  batch: (a, b) => batchYear(b) - batchYear(a),
  climbs: (a, b) => b.joined.length - a.joined.length,
  recent: (a, b) => lastAt(b) - lastAt(a),
};
export const sortDirectory = (rows: FullRow[], by: DirectorySort): FullRow[] => [...rows].sort(SORTERS[by]); // stable: ties keep name order

export interface DirectoryState { text: string; view: DirectoryView; batch: string; stage: string; sort: DirectorySort }
export const DEFAULTS: DirectoryState = { text: '', view: 'all', batch: '', stage: '', sort: 'name' };
const KEYS: Record<keyof DirectoryState, string> = { text: 'q', view: 'view', batch: 'batch', stage: 'stage', sort: 'sort' };
const oneOf = <T extends string>(v: string | null, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);

export function readDirectoryState(p: URLSearchParams, views: readonly DirectoryView[]): DirectoryState {
  return {
    text: p.get('q') ?? '', batch: p.get('batch') ?? '', stage: p.get('stage') ?? '',
    view: oneOf(p.get('view'), views, 'all'), sort: oneOf(p.get('sort'), DIRECTORY_SORTS.map(([k]) => k), 'name'),
  };
}

// Defaults are left out, so the plain page keeps a clean URL.
export function writeDirectoryState(s: DirectoryState): URLSearchParams {
  const p = new URLSearchParams();
  for (const k of Object.keys(KEYS) as (keyof DirectoryState)[]) if (s[k] !== DEFAULTS[k]) p.set(KEYS[k], s[k]);
  return p;
}
