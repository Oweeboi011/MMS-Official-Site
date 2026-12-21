import type { RecordRow } from './records';
import { expensesTotal, type AdminReg, type Expense } from './adminRegistrations';
import { toCloseoutReport, type CloseoutReport } from './climbCloseout';
import type { ClimbDetail } from './climbDetail';
import { feeCollection, moneyCheck, participantShares } from './climbMoney';
import { sheetRows } from './climbDaySheet';

export interface AutoSources {
  climbId: string;
  climb: ClimbDetail | null;
  regs: AdminReg[];
  contacts: RecordRow[];
  expenses: Expense[];
}

const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const statOf = (climb: ClimbDetail, label: string) => climb.stats.find((s) => s.label === label)?.value ?? '';

function details(climb: ClimbDetail | null, confirmed: AdminReg[]): CloseoutReport['details'] {
  const base = toCloseoutReport('', {}).details;
  if (!climb) return base;
  return {
    ...base,
    classification: `${climb.type} climb`,
    trailName: climb.location,
    trailClass: statOf(climb, 'Trail class') || climb.rating || '',
    elevation: (climb.elevation ?? '').replace(/[^\d,]/g, ''),
    officials: climb.officers.map((o) => ({ role: o.role, name: o.name })),
    itinerary: climb.itinerary.flatMap((d, i) => d.entries.map((e) => ({ day: d.day || `Day ${i + 1}`, time: e.time, activity: e.activity, masl: '' }))),
    people: confirmed.map((r) => ({ name: r.name, type: r.memberType, positive: '', negative: '' })),
  };
}

function financial(confirmed: AdminReg[], all: AdminReg[], expenses: Expense[]): CloseoutReport['financial'] {
  const feeLines = feeCollection(all);
  const collected = feeLines.reduce((t, l) => t + l.collected, 0);
  const expected = feeLines.reduce((t, l) => t + l.expected, 0);
  const spent = expensesTotal(expenses);
  const check = moneyCheck(all);
  return {
    verifiedCollections: check.verified, refunds: check.refunds, actualExpenses: spent, mmsIncome: 0,
    outstandingBalances: Math.max(expected - collected, 0), unverifiedPayments: check.awaiting, unpricedRegistrations: 0,
    surplus: Math.max(collected - spent, 0), shortfall: Math.max(spent - collected, 0), handoverAmount: 0, handoverDate: '', recipient: '',
    feeLines, expenseLines: expenses.map((e) => ({ label: e.label, amount: e.amount })),
    participants: participantShares(confirmed, feeLines.map((l) => l.label)),
  };
}

// The post-climb report the site can fill by itself from the climb's records, until officers file theirs.
export function autoCloseout({ climbId, climb, regs, contacts, expenses }: AutoSources): CloseoutReport {
  const confirmed = regs.filter((r) => r.status === 'confirmed');
  const roster = sheetRows(confirmed).flatMap((r) => [{ key: r.id, name: r.name }, ...r.guests.map((g, i) => ({ key: `${r.id}#${i}`, name: g }))]);
  return {
    ...toCloseoutReport(climbId, { title: climb?.title ?? climbId, status: 'auto' }),
    actualDates: climb?.dates ?? '',
    actualLocation: climb?.location ?? '',
    details: details(climb, confirmed),
    contacts: contacts.map((c) => ({ role: text(c.role), name: text(c.name), mobile: text(c.mobile), notes: text(c.notes) })),
    roster,
    financial: financial(confirmed, regs, expenses),
  };
}
