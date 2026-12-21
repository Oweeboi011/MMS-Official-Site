// Member leaderboards (owner ask 2026-12-05): most climbs joined, led, training sessions attended and talks given.
import { eventAt, type FullRow } from './memberDirectory';

export interface Board { title: string; leaders: { uid: string; name: string; count: number; label: string }[] }
// Period: all time, the last 12 months or this calendar year; `since` is a start ms (0 = all time).
export const PERIODS = [['all', 'All time'], ['12m', 'Last 12 months'], ['year', 'This year']] as const;
export type Period = (typeof PERIODS)[number][0];
export function periodStart(period: Period, now: Date): number {
  if (period === '12m') { const d = new Date(now); d.setFullYear(d.getFullYear() - 1); return d.getTime(); }
  return period === 'year' ? new Date(`${now.getFullYear()}-01-01T00:00:00+08:00`).getTime() : 0;
}

const climbs = (list: { at: number }[], since: number) => list.filter((c) => !since || c.at >= since).length;
const events = (list: { start?: string }[], since: number) => list.filter((e) => !since || eventAt(e.start) >= since).length;
const BOARDS: [string, (n: number) => string, (r: FullRow, since: number) => number][] = [
  ['Most climbs joined', (n) => (n === 1 ? '1 climb' : `${n} climbs`), (r, s) => climbs(r.joined, s)],
  ['Most climbs led', (n) => `${n} as officer`, (r, s) => climbs(r.officerOn, s)],
  ['Most training attended', (n) => (n === 1 ? '1 session' : `${n} sessions`), (r, s) => events(r.trained, s)],
  ['Most talks given', (n) => (n === 1 ? '1 talk' : `${n} talks`), (r, s) => events(r.speaker, s)],
];

// Top `size` per board (ties keep name order); people with none are left off, so a board can be empty.
export function leaderboards(rows: FullRow[], size = 5, since = 0): Board[] {
  return BOARDS.map(([title, label, count]) => ({
    title,
    leaders: rows.map((r) => ({ uid: r.uid, name: r.name, count: count(r, since) })).filter((l) => l.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, size)
      .map((l) => ({ ...l, label: label(l.count) })),
  }));
}
