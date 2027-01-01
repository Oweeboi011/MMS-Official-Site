// Who takes part in what, from each registration's fees (old app utils/climbers.js + availment counts, ported).
// Multi-trail climbs name trail fees "Mt. TENGLAWAN - Guide Fee": the prefix before " - " is the trail.
import { feeItems, selfPaidItems, sumFeeAmounts, type FeeContext, type FeeReg } from './feeEngine';
import { getGuests, type Guest } from './guests';
import type { FeeItem } from './registration';

export type ClimbReg = FeeReg & { id: string; name: string };
const active = <T extends ClimbReg>(regs: T[]) => regs.filter((r) => r.status !== 'cancelled');
const byName = (a: ClimbReg, b: ClimbReg) => (a.name || '').localeCompare(b.name || '');

export function trailOf(label: string): string | null {
  const i = label.indexOf(' - ');
  return i > 0 ? label.slice(0, i).trim() : null;
}

const labelsOf = (reg: ClimbReg, ctx: FeeContext) => new Set(feeItems(reg, ctx, true).map((i) => i.label));
// Finisher certificates bought on a trail (a medical certificate is a document, not one of these).
export const isFinisherCertificate = (label: string) => /certificate/i.test(label) && !/medic/i.test(label);
export const certificateLabels = (ctx: FeeContext, trail: string) =>
  ctx.fees.filter((f) => trailOf(f.label) === trail && isFinisherCertificate(f.label)).map((f) => f.label);
export const certificateCount = (reg: ClimbReg, ctx: FeeContext, labels: string[]) =>
  (labels.length ? feeItems(reg, ctx, true).filter((i) => labels.includes(i.label)).length : 0);

export interface Column<T> { title: string; labels: string[]; regs: T[] }

// Who's climbing which trail (only multi-trail climbs have any).
export function groupByTrail<T extends ClimbReg>(regs: T[], ctx: FeeContext): { trails: Column<T>[]; none: T[] } {
  const names = [...new Set(ctx.fees.map((f) => trailOf(f.label)).filter((t): t is string => Boolean(t)))];
  const trails = names.map((title) => ({ title, labels: ctx.fees.filter((f) => trailOf(f.label) === title).map((f) => f.label), regs: [] as T[] }));
  const none: T[] = [];
  for (const reg of active(regs)) {
    const mine = new Set([...labelsOf(reg, ctx)].map(trailOf).filter(Boolean));
    trails.forEach((t) => mine.has(t.title) && t.regs.push(reg));
    if (!mine.size) none.push(reg);
  }
  trails.forEach((t) => t.regs.sort(byName));
  return { trails, none: none.sort(byName) };
}

const isAccommodation = (f: FeeItem) => !f.isGuestFee && !trailOf(f.label) && /accom/i.test(f.label);

// Who stays in each accommodation option the climb sells; people who paid directly still stay.
export function groupByAccommodation<T extends ClimbReg>(regs: T[], ctx: FeeContext): { options: Column<T>[]; none: T[] } {
  const options = ctx.fees.filter(isAccommodation).map((f) => ({ title: f.label.trim(), labels: [f.label], regs: [] as T[] }));
  const none: T[] = [];
  for (const reg of active(regs)) {
    const mine = labelsOf(reg, ctx);
    const picked = options.filter((o) => mine.has(o.labels[0]));
    picked.forEach((o) => o.regs.push(reg));
    if (!picked.length) none.push(reg);
  }
  options.forEach((o) => o.regs.sort(byName));
  return { options, none: none.sort(byName) };
}

// A member's guests who come along in a column: not taken off every one of its fees.
export const guestsIn = (reg: ClimbReg, labels: string[]): Guest[] =>
  getGuests(reg).filter((g) => !labels.length || !labels.every((l) => g.excludedFees?.includes(l)));

export const peopleIn = (regs: ClimbReg[], labels: string[]) => regs.reduce((n, r) => n + 1 + guestsIn(r, labels).length, 0);

export interface Shareable { label: string; amount: string; availing: ClimbReg[]; groups: string[][]; solo: ClimbReg[]; unitsNeeded: number }

const availing = (reg: FeeReg, label: string) => Boolean((Array.isArray(reg.feeBreakdown) ? reg.feeBreakdown : []).find((f: { label?: string; selected?: boolean }) => f.label === label)?.selected);

// Shared services (porter): who opted in, how they're grouped, and how many units to book (groups in use + solo).
export function shareables(regs: ClimbReg[], ctx: FeeContext): Shareable[] {
  return ctx.fees.filter((f) => f.shareable && f.optional && !f.isGuestFee).map((f) => {
    const on = active(regs).filter((r) => availing(r, f.label));
    const groups = (ctx.groups[f.label] ?? []).filter((ids) => ids.some((id) => on.some((r) => r.id === id)));
    const grouped = new Set(groups.flat());
    const solo = on.filter((r) => !grouped.has(r.id));
    return { label: f.label, amount: f.amount, availing: on, groups, solo, unitsNeeded: groups.length + solo.length };
  });
}

export interface SelfPaidRow { label: string; people: number; total: number; names: string[] }

// What parties pay the venue or locals themselves, per fee: MMS doesn't collect these.
export function selfPaidSummary(regs: ClimbReg[], ctx: FeeContext): { rows: SelfPaidRow[]; total: number } {
  const rows = new Map<string, SelfPaidRow & { items: { amount: string }[] }>();
  for (const reg of active(regs)) {
    for (const item of selfPaidItems(reg, ctx)) {
      const row = rows.get(item.label) ?? { label: item.label, people: 0, total: 0, names: [], items: [] };
      row.items.push(item);
      row.people += 1;
      if (!row.names.includes(reg.name)) row.names.push(reg.name);
      rows.set(item.label, row);
    }
  }
  const list = [...rows.values()].map(({ items, ...r }) => ({ ...r, total: sumFeeAmounts(items).total }));
  return { rows: list, total: list.reduce((n, r) => n + r.total, 0) };
}
