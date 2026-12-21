// Per-batch summary for Admin → Members: how many members each batch has, how many are active, and what they did.
import type { FullRow } from './memberDirectory';

export interface BatchLine { batch: string; members: number; active: number; climbs: number; led: number; talks: number }

// Members only; newest batch first, unknown batch ('—') last.
export function batchSummary(rows: FullRow[]): BatchLine[] {
  const by = new Map<string, BatchLine>();
  for (const r of rows.filter((x) => x.member)) {
    const b = by.get(r.batch) ?? { batch: r.batch, members: 0, active: 0, climbs: 0, led: 0, talks: 0 };
    by.set(r.batch, { ...b, members: b.members + 1, active: b.active + Number(r.active), climbs: b.climbs + r.joined.length, led: b.led + r.officerOn.length, talks: b.talks + r.speaker.length });
  }
  const rank = (b: string) => (b === '—' ? -1 : Number(b) || 0);
  return [...by.values()].sort((a, b) => rank(b.batch) - rank(a.batch));
}
