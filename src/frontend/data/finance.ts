// financeSummary/current (refreshFinanceSummary, daily): money per climb and its team leader, per merch item; no registrant names. Plain data: no Firebase here. Mirrors firestore.rules.
import { csvRows } from '../lib/csv';
import { isOfficer } from './contentRights';
import { sessionKey as sessionName } from './feeModel';
import type { CalendarEvent } from '../lib/monthGrid';

export const canSeeFinance = isOfficer; // admins and every group: BOT, ExeCom, TCom

const MONEY = ['people', 'expected', 'verified', 'inReview', 'refunds', 'expenses', 'budget', 'outstanding', 'net', 'donations', 'mmsIncome', 'sponsored'] as const;
type Money = Record<(typeof MONEY)[number], number>;
interface SessionMoney { session: string; fees: number; expenses: number } // training batches (ADR 0020)
// handover (Finance #11): remittance status from the Open Climb report, e.g. 'handed over'.
export interface ClimbFinance extends Money { climbId: string; title: string; date: string; cancelled: boolean; teamLeader: string; training: boolean; sessions: SessionMoney[]; handover: string }
const MERCH_MONEY = ['orders', 'pieces', 'expected', 'verified', 'inReview', 'outstanding', 'costs', 'net'] as const;
type MerchMoney = Record<(typeof MERCH_MONEY)[number], number>;
export interface MerchFinance extends MerchMoney { merchId: string; title: string; date: string; paidByMonth: Record<string, number> }
// Costs of calendar events that aren't climbs; they collect no payments, so net is minus the expenses.
export interface EventFinance { entryId: string; title: string; date: string; live: boolean; expenses: number; budget: number }
export interface Finance { climbs: ClimbFinance[]; merch: MerchFinance[]; events: EventFinance[]; updatedAt: number }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

const byMonth = (v: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(v && typeof v === 'object' ? (v as Record<string, unknown>) : {}).map(([k, n]) => [k, num(n)]));

export function toFinance(d: Record<string, unknown> | undefined): Finance {
  const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  return {
    updatedAt: millis(d?.updatedAt),
    climbs: list(d?.climbs).map((r) => ({
      climbId: String(r.climbId ?? ''), title: String(r.title ?? ''), date: String(r.date ?? ''), cancelled: r.cancelled === true, teamLeader: String(r.teamLeader ?? ''),
      training: r.training === true, handover: String(r.handover ?? ''), sessions: list(r.sessions).map((x) => ({ session: String(x.session ?? ''), fees: num(x.fees), expenses: num(x.expenses) })),
      ...(Object.fromEntries(MONEY.map((k) => [k, num(r[k])])) as Money),
    })),
    merch: list(d?.merch).map((r) => ({
      merchId: String(r.merchId ?? ''), title: String(r.title ?? ''), date: String(r.date ?? ''), paidByMonth: byMonth(r.paidByMonth),
      ...(Object.fromEntries(MERCH_MONEY.map((k) => [k, num(r[k])])) as MerchMoney),
    })),
    events: list(d?.events).map((r) => ({ entryId: String(r.entryId ?? ''), title: String(r.title ?? ''), date: String(r.date ?? ''), live: r.live === true, expenses: num(r.expenses), budget: num(r.budget) })),
  };
}

// What registrations owe and have paid on one climb, or what one training session's fees add up to.
export function feeTotals(f: Finance, climbId: string, session?: string): { fees: number; collected?: number } {
  const row = f.climbs.find((c) => c.climbId === climbId);
  // Tags differing only in case or spacing are separate rows in the summary.
  if (session) return { fees: (row?.sessions ?? []).filter((s) => sessionName(s.session) === sessionName(session)).reduce((sum, s) => sum + s.fees, 0) };
  return { fees: row?.expected ?? 0, collected: row?.verified ?? 0 };
}

export const financeYears = (f: Finance) => [...new Set([...f.climbs, ...f.merch, ...f.events].map((c) => c.date.slice(0, 4)).filter(Boolean))].sort().reverse();

// Outstanding leaves out cancelled climbs: nobody owes for a climb that didn't happen.
export const totalsOf = (rows: ClimbFinance[]): Money =>
  Object.fromEntries(MONEY.map((k) => [k, rows.reduce((s, r) => s + (k === 'outstanding' && r.cancelled ? 0 : r[k]), 0)])) as Money;

export const eventCosts = (rows: EventFinance[]) => rows.reduce((s, r) => s + r.expenses, 0);
export const eventOverBudget = (e: EventFinance) => e.budget > 0 && e.expenses > e.budget;

// What needs a look: money waiting for review, climbs that lost money, done climbs still owed, nobody to remit.
const pastAndLive = (c: ClimbFinance, today: string) => Boolean(c.date) && c.date < today && !c.cancelled;
// Finance #11: money came in for a past climb and the report doesn't show it handed over yet.
const notHandedOver = (c: ClimbFinance, today: string) => !c.training && c.verified > 0 && pastAndLive(c, today) && Boolean(c.handover) && c.handover !== 'handed over';

export function financeFlags(c: ClimbFinance, today: string): string[] {
  return [
    c.inReview > 0 && 'Payments to review',
    c.net < 0 && 'Spent more than collected',
    c.outstanding > 0 && pastAndLive(c, today) && 'Unpaid after the climb',
    !c.teamLeader && !c.cancelled && c.verified > 0 && 'No team leader to remit',
    c.budget > 0 && c.expenses > c.budget && 'Over budget',
    notHandedOver(c, today) && `Not handed over (${c.handover})`,
  ].filter((f): f is string => Boolean(f));
}

// The nightly summary normally lands every 24 h; older than 26 h means a run failed.
export const isStale = (updatedAt: number, now: number) => updatedAt > 0 && now - updatedAt > 26 * 3_600_000;
export const ALL_YEARS = 'all';
// A refresh re-reads every registration; one within 5 minutes of the last update is blocked to save reads.
const REFRESH_GAP_MS = 5 * 60_000;
export const refreshTooSoon = (updatedAt: number, now: number) => updatedAt > 0 && now - updatedAt < REFRESH_GAP_MS;

// Climb table order (Finance #9): newest date (the summary's order), or a money column; cancelled stay last.
export const CLIMB_SORTS = [['date', 'Date'], ['net', 'Net, lowest first'], ['outstanding', 'Outstanding, highest first'], ['verified', 'Collected, highest first']] as const;
export type ClimbSort = (typeof CLIMB_SORTS)[number][0];
export function sortClimbs(rows: ClimbFinance[], by: ClimbSort): ClimbFinance[] {
  const order = by === 'date' ? [...rows] : [...rows].sort((a, b) => (by === 'net' ? a.net - b.net : b[by] - a[by]));
  return [...order.filter((c) => !c.cancelled), ...order.filter((c) => c.cancelled)];
}

// Climb table columns; all-zero ones hide (except the core money) so the table fits.
export const CLIMB_COLUMNS = [
  { key: 'people', label: 'People', always: true }, { key: 'expected', label: 'Expected', always: true },
  { key: 'verified', label: 'Collected', always: true }, { key: 'inReview', label: 'In review' },
  { key: 'outstanding', label: 'Outstanding' }, { key: 'refunds', label: 'Refunds' }, { key: 'expenses', label: 'Expenses' }, { key: 'budget', label: 'Budget' },
  { key: 'net', label: 'Net', always: true }, { key: 'donations', label: 'Donations' }, { key: 'mmsIncome', label: 'MMS income' }, { key: 'sponsored', label: 'Sponsored' },
] as const satisfies { key: keyof Money; label: string; always?: boolean }[];
export const shownColumns = (rows: ClimbFinance[]) =>
  CLIMB_COLUMNS.filter((c) => ('always' in c && c.always) || rows.some((r) => r[c.key] !== 0));

// Money by the month of the climb (session expenses by session date when known); merch money by the month it was verified (Finance #5), its costs in its order-by month.
// Finance #4: a session's date = the calendar session linked to that training record whose title is the session tag.
// Tags are free text, so an unmatched session keeps the training's own date.
export type SessionDates = Map<string, string>;
export const sessionKey = (climbId: string, session: string) => `${climbId}|${session.trim().toLowerCase()}`;
export const sessionDates = (events: CalendarEvent[]): SessionDates =>
  new Map(events.filter((e) => e.trainingRecordId && !e.removed && e.start).map((e) => [sessionKey(e.trainingRecordId ?? '', e.title), e.start.slice(0, 10)]));

export interface MonthMoney { month: string; collected: number; refunds: number; expenses: number; net: number; balance: number }
export function monthly(climbs: ClimbFinance[], merch: MerchFinance[], dated: SessionDates = new Map(), events: EventFinance[] = []): MonthMoney[] {
  const by = new Map<string, MonthMoney>();
  const put = (date: string, collected: number, refunds: number, expenses: number) => {
    const month = date.slice(0, 7) || 'No date';
    const m = by.get(month) ?? { month, collected: 0, refunds: 0, expenses: 0, net: 0, balance: 0 };
    m.collected += collected;
    m.refunds += refunds;
    m.expenses += expenses;
    m.net = m.collected - m.refunds - m.expenses;
    by.set(month, m);
  };
  for (const c of climbs) {
    let moved = 0; // session expenses booked in their session's month
    for (const s of c.sessions) {
      const day = dated.get(sessionKey(c.climbId, s.session));
      if (day) { put(day, 0, 0, s.expenses); moved += s.expenses; }
    }
    put(c.date, c.verified, c.refunds, c.expenses - moved);
  }
  for (const m of merch) {
    const paid = Object.entries(m.paidByMonth);
    if (paid.length) {
      for (const [month, amount] of paid) put(month, amount, 0, 0);
    } else {
      put(m.date, m.verified, 0, 0);
    }
  }
  const costs = [...merch.map((m) => ({ date: m.date, spent: m.costs })), ...events.map((e) => ({ date: e.date, spent: e.expenses }))];
  for (const c of costs.filter((x) => x.spent)) put(c.date, 0, 0, c.spent);
  // Running balance: every month's net so far (the shown period only, so it starts at zero).
  let balance = 0;
  return [...by.values()].sort((a, b) => a.month.localeCompare(b.month)).map((m) => {
    balance += m.net;
    return { ...m, balance };
  });
}

export const monthsCsv = (months: MonthMoney[]) =>
  csvRows([['Month', 'Collected', 'Refunds', 'Expenses', 'Net', 'Running balance'], ...months.map((m) => [m.month, m.collected, m.refunds, m.expenses, m.net, m.balance])]);

// Past climbs with money in whose report doesn't show the handover yet (Finance #11).
export const notHandedOverCount = (climbs: ClimbFinance[], today: string) => climbs.filter((c) => financeFlags(c, today).some((f) => f.startsWith('Not handed over'))).length;

export function financeCsv(climbs: ClimbFinance[], merch: MerchFinance[], events: EventFinance[] = []): string {
  return csvRows([
    ['Type', 'Name', 'Date', 'Team leader', 'People / orders', 'Expected', 'Collected', 'In review', 'Outstanding', 'Refunds', 'Expenses', 'Net', 'Donations', 'MMS income', 'Session fees picked', 'Session expenses', 'Budget', 'Handover', 'Sponsored fees'],
    // Session lines break down their training's totals: own columns, so summing Expected or Expenses counts once.
    ...climbs.flatMap((c) => [[c.training ? 'Training' : 'Climb', c.title, c.date, c.teamLeader, c.people, c.expected, c.verified, c.inReview, c.outstanding, c.refunds, c.expenses, c.net, c.donations, c.mmsIncome, '', '', c.budget, c.handover, c.sponsored], ...c.sessions.map((x) => ['Session', `${c.title}: ${x.session}`, c.date, '', '', '', '', '', '', '', '', '', '', '', x.fees, x.expenses, '', '', ''])]),
    ...merch.map((m) => ['Merch', m.title, m.date, '', m.orders, m.expected, m.verified, m.inReview, m.outstanding, 0, m.costs, m.net, 0, 0, '', '', '', '', '']),
    ...events.map((e) => ['Event', e.title, e.date, '', '', 0, 0, 0, 0, 0, e.expenses, -e.expenses, 0, 0, '', '', e.budget, '', '']),
  ]);
}

// One year against the year before (Finance #20). For the current year, the year before is cut at the same day, so a
// part year isn't set against a full one. null when the year before has nothing.
export interface YearLine { label: string; now: number; before: number }
export function compareYears(data: Finance, year: string, today: string): { before: string; sameDay: boolean; lines: YearLine[] } | null {
  const before = String(Number(year) - 1);
  const sameDay = today.startsWith(year);
  const upTo = sameDay ? `${before}${today.slice(4)}` : `${before}-12-31`;
  const pick = <T extends { date: string }>(rows: T[], y: string, end: string) => rows.filter((r) => r.date.startsWith(y) && r.date <= end);
  const sum = (y: string, end: string) => {
    const c = pick(data.climbs, y, end);
    const t = totalsOf(c);
    const m = pick(data.merch, y, end);
    const merch = m.reduce((n, x) => n + x.verified, 0);
    const costs = m.reduce((n, x) => n + x.costs, 0); // merch supplier costs count as expenses (Finance #13)
    const other = costs + eventCosts(pick(data.events, y, end));
    return { climbs: c.filter((x) => !x.cancelled).length, people: t.people, collected: t.verified + merch, expenses: t.expenses + other, net: t.net + merch - other, mmsIncome: t.mmsIncome };
  };
  const a = sum(year, `${year}-12-31`);
  const b = sum(before, upTo);
  if (!b.climbs && !b.collected && !b.expenses) return null;
  const LABELS: [keyof typeof a, string][] = [['climbs', 'Climbs and trainings'], ['people', 'People'], ['collected', 'Collected'], ['expenses', 'Expenses'], ['net', 'Net funds'], ['mmsIncome', 'MMS income']];
  return { before, sameDay, lines: LABELS.map(([k, label]) => ({ label, now: a[k], before: b[k] })) };
}
