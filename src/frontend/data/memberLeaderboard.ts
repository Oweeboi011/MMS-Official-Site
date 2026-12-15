// Member leaderboards (owner ask 2026-12-05): most climbs joined, led, training sessions attended and talks given.
import type { FullRow } from './memberDirectory';

export interface Board { title: string; leaders: { uid: string; name: string; count: number; label: string }[] }
const BOARDS: [string, (n: number) => string, (r: FullRow) => number][] = [
  ['Most climbs joined', (n) => (n === 1 ? '1 climb' : `${n} climbs`), (r) => r.joined.length],
  ['Most climbs led', (n) => `${n} as officer`, (r) => r.officerOn.length],
  ['Most training attended', (n) => (n === 1 ? '1 session' : `${n} sessions`), (r) => r.trained.length],
  ['Most talks given', (n) => (n === 1 ? '1 talk' : `${n} talks`), (r) => r.speaker.length],
];

// Top `size` per board (ties keep name order); people with none are left off, so a board can be empty.
export function leaderboards(rows: FullRow[], size = 5): Board[] {
  return BOARDS.map(([title, label, count]) => ({
    title,
    leaders: rows.map((r) => ({ uid: r.uid, name: r.name, count: count(r) })).filter((l) => l.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, size)
      .map((l) => ({ ...l, label: label(l.count) })),
  }));
}
