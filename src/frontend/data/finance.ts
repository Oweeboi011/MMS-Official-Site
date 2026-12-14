// financeSummary/current (refreshFinanceSummary, daily): money per climb and its team leader, no registrant names. Plain data: no Firebase here. Mirrors firestore.rules.
import { isOfficer } from './contentRights';

export const canSeeFinance = isOfficer; // admins and every group: BOT, ExeCom, TCom

const MONEY = ['people', 'expected', 'verified', 'inReview', 'refunds', 'expenses', 'outstanding', 'net', 'donations'] as const;
type Money = Record<(typeof MONEY)[number], number>;
export interface ClimbFinance extends Money { climbId: string; title: string; date: string; cancelled: boolean; teamLeader: string }
export interface Finance { climbs: ClimbFinance[]; updatedAt: number }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

export function toFinance(d: Record<string, unknown> | undefined): Finance {
  const rows = Array.isArray(d?.climbs) ? (d.climbs as Record<string, unknown>[]) : [];
  return {
    updatedAt: millis(d?.updatedAt),
    climbs: rows.map((r) => ({
      climbId: String(r.climbId ?? ''), title: String(r.title ?? ''), date: String(r.date ?? ''), cancelled: r.cancelled === true, teamLeader: String(r.teamLeader ?? ''),
      ...(Object.fromEntries(MONEY.map((k) => [k, num(r[k])])) as Money),
    })),
  };
}

export const financeYears = (f: Finance) => [...new Set(f.climbs.map((c) => c.date.slice(0, 4)).filter(Boolean))].sort().reverse();

export const totalsOf = (rows: ClimbFinance[]): Money =>
  Object.fromEntries(MONEY.map((k) => [k, rows.reduce((s, r) => s + r[k], 0)])) as Money;

// What needs a look: money waiting for review, climbs that lost money, done climbs still owed.
export function financeFlags(c: ClimbFinance, today: string): string[] {
  return [
    c.inReview > 0 && 'Payments to review',
    c.net < 0 && 'Spent more than collected',
    c.outstanding > 0 && c.date && c.date < today && !c.cancelled && 'Unpaid after the climb',
  ].filter((f): f is string => Boolean(f));
}
