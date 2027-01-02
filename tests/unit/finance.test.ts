import { monthsCsv, notHandedOverCount, sessionDates, canSeeFinance, financeCsv, financeFlags, financeYears, isStale, monthly, shownColumns, toFinance, totalsOf, compareYears, refreshTooSoon, sortClimbs } from '../../src/frontend/data/finance';

const row = { climbId: 'c1', title: 'Pulag', date: '2026-12-05', cancelled: false, teamLeader: 'Cara', training: false, handover: '', sessions: [], budget: 0, people: 2, expected: 2000, verified: 1500, inReview: 0, refunds: 0, expenses: 0, outstanding: 500, net: 1500, donations: 0, mmsIncome: 0, sponsored: 0 };

describe('finance report', () => {
  it('is for admins, BOT, ExeCom and TCom only', () => {
    expect(canSeeFinance({ role: 'admin', groups: [] })).toBe(true);
    expect(canSeeFinance({ role: 'member', groups: ['execom'] })).toBe(true);
    expect(canSeeFinance({ role: 'member', groups: ['tcom'] })).toBe(true);
    expect(canSeeFinance({ role: 'member', groups: ['bot'] })).toBe(true);
    expect(canSeeFinance({ role: 'member', groups: [] })).toBe(false);
  });

  it('reads the stored summary and drops junk', () => {
    const f = toFinance({ climbs: [{ ...row, net: 'x', extra: 1 }], updatedAt: { toMillis: () => 5 } });
    expect(f).toEqual({ updatedAt: 5, climbs: [{ ...row, net: 0 }], merch: [], events: [] });
    expect(toFinance(undefined)).toEqual({ updatedAt: 0, climbs: [], merch: [], events: [] });
  });

  it('flags what needs a look', () => {
    expect(financeFlags(row, '2026-12-01')).toEqual([]);
    expect(financeFlags(row, '2026-12-06')).toEqual(['Unpaid after the climb']);
    expect(financeFlags({ ...row, cancelled: true }, '2026-12-06')).toEqual([]);
    expect(financeFlags({ ...row, inReview: 1, net: -1 }, '2026-12-01')).toEqual(['Payments to review', 'Spent more than collected']);
    expect(financeFlags({ ...row, teamLeader: '' }, '2026-12-01')).toEqual(['No team leader to remit']);
    expect(financeFlags({ ...row, teamLeader: '', verified: 0 }, '2026-12-01')).toEqual([]); // nothing to remit yet
  });

  it('calls the report stale after 26 hours', () => {
    expect(isStale(0, 1e12)).toBe(false);
    expect(isStale(1e12, 1e12 + 25 * 3_600_000)).toBe(false);
    expect(isStale(1e12, 1e12 + 27 * 3_600_000)).toBe(true);
  });

  it('totals and lists years newest first', () => {
    const f = { updatedAt: 0, climbs: [row, { ...row, climbId: 'c2', date: '2025-03-01' }], merch: [], events: [] };
    expect(financeYears(f)).toEqual(['2026', '2025']);
    expect(totalsOf(f.climbs)).toMatchObject({ verified: 3000, outstanding: 1000, people: 4 });
    expect(totalsOf([row, { ...row, cancelled: true }]).outstanding).toBe(500); // cancelled climbs owe nothing
  });

  const shirt = { merchId: 'm1', title: 'Shirt', date: '2026-11-20', orders: 2, pieces: 3, expected: 1350, verified: 900, inReview: 450, outstanding: 450, costs: 0, net: 900, paidByMonth: {} };

  it('reads merch rows', () => {
    expect(toFinance({ merch: [{ ...shirt, orders: 'x' }] }).merch).toEqual([{ ...shirt, orders: 0 }]);
  });

  it('hides money columns that are zero for every climb, keeping the core ones', () => {
    expect(shownColumns([row]).map((c) => c.key)).toEqual(['people', 'expected', 'verified', 'outstanding', 'net']);
  });

  it('sums money per month, climbs and merch together', () => {
    expect(monthly([row, { ...row, date: '2026-11-02', verified: 100, expenses: 300 }], [shirt])).toEqual([
      { month: '2026-11', collected: 1000, refunds: 0, expenses: 300, net: 700, balance: 700 },
      { month: '2026-12', collected: 1500, refunds: 0, expenses: 0, net: 1500, balance: 2200 },
    ]);
    // Finance #5: merch money in the month it was verified; its costs in the order-by month.
    expect(monthly([], [{ ...shirt, costs: 400, paidByMonth: { '2026-10': 900 } }])).toEqual([
      { month: '2026-10', collected: 900, refunds: 0, expenses: 0, net: 900, balance: 900 },
      { month: '2026-11', collected: 0, refunds: 0, expenses: 400, net: -400, balance: 500 },
    ]);
  });

  it('flags over budget and a past climb not yet handed over (Finance #11, #12)', () => {
    expect(financeFlags({ ...row, budget: 100, expenses: 200, handover: 'report in review' }, '2026-12-31')).toEqual(['Unpaid after the climb', 'Over budget', 'Not handed over (report in review)']);
    expect(financeFlags({ ...row, outstanding: 0, handover: 'handed over' }, '2026-12-31')).toEqual([]);
  });

  it('exports climbs and merch as CSV', () => {
    const lines = financeCsv([row], [shirt]).split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('"Climb","Pulag","2026-12-05","Cara","2","2000","1500","0","500","0","0","1500","0","0","","","0","","0"');
    expect(lines[2]).toMatch(/^"Merch","Shirt"/);
    expect(financeCsv([{ ...row, net: -500 }], []).split('\r\n')[1]).toContain('"-500"');
  });

  it('reads trainings with their sessions and lists sessions in the CSV (ADR 0020)', () => {
    const f = toFinance({ climbs: [{ ...row, climbId: 'b1', title: 'BMCM 2027', training: true, sessions: [{ session: 'Session 3', fees: 600, expenses: 800 }] }] });
    expect(f.climbs[0]).toMatchObject({ training: true, sessions: [{ session: 'Session 3', fees: 600, expenses: 800 }] });
    const lines = financeCsv(f.climbs, []).split(/\r?\n/);
    expect(lines[1]).toMatch(/^"Training","BMCM 2027"/);
    expect(lines[2]).toBe('"Session","BMCM 2027: Session 3","2026-12-05","","","","","","","","","","","","600","800","","",""'); // own columns: no double count
  });

  it('books session expenses in the month of the linked calendar session (Finance #4)', () => {
    const dated = sessionDates([
      { start: '2026-11-08', title: 'Session 3 ', kind: 'Training', trainingRecordId: 'b1' },
      { start: '2026-09-01', title: 'Session 9', kind: 'Training', trainingRecordId: 'b1', removed: true },
    ]);
    expect([...dated]).toEqual([['b1|session 3', '2026-11-08']]);
    const bmcm = { ...row, climbId: 'b1', training: true, verified: 0, expenses: 1000, sessions: [{ session: 'Session 3', fees: 0, expenses: 800 }, { session: 'Untagged', fees: 0, expenses: 0 }] };
    expect(monthly([bmcm], [], dated).map((m) => [m.month, m.expenses])).toEqual([['2026-11', 800], ['2026-12', 200]]);
  });

  it('exports months, counts climbs not handed over, and counts merch costs year on year', () => {
    expect(monthsCsv([{ month: '2026-12', collected: 10, refunds: 0, expenses: 4, net: 6, balance: 6 }]).split('\r\n')[1]).toBe('"2026-12","10","0","4","6","6"');
    expect(notHandedOverCount([{ ...row, handover: 'approved' }, { ...row, handover: 'handed over' }], '2026-12-31')).toBe(1);
    const data = { updatedAt: 0, climbs: [row, { ...row, date: '2025-12-05' }], merch: [{ ...shirt, date: '2026-11-20', costs: 400 }], events: [] };
    expect(compareYears(data, '2026', '2027-01-01')?.lines.find((l) => l.label === 'Net funds')).toEqual({ label: 'Net funds', now: 1500 + 900 - 400, before: 1500 });
  });

  it('shows MMS income (guest and new-member registration fees) only when there is some', () => {
    expect(shownColumns([{ ...row, mmsIncome: 450 }]).map((c) => c.key)).toContain('mmsIncome');
    expect(totalsOf([{ ...row, mmsIncome: 450 }, { ...row, mmsIncome: 1500 }]).mmsIncome).toBe(1950);
  });
});

describe('running balance', () => {
  it('adds each month’s net to the months before it', () => {
    const m = monthly([{ ...row, date: '2026-11-02', net: 0, verified: 1000, refunds: 0, expenses: 400 }, { ...row, date: '2026-12-05', verified: 500, refunds: 100, expenses: 600 }], []);
    expect(m.map((x) => [x.month, x.net, x.balance])).toEqual([['2026-11', 600, 600], ['2026-12', -200, 400]]);
  });
});

describe('year against the year before', () => {
  const data = { updatedAt: 0, merch: [], events: [], climbs: [
    { ...row, climbId: 'a', date: '2026-03-01', verified: 1000, net: 1000 },
    { ...row, climbId: 'b', date: '2025-02-01', verified: 400, net: 400 },
    { ...row, climbId: 'c', date: '2025-11-01', verified: 900, net: 900 },
  ] };
  it('cuts the year before at the same day for the current year', () => {
    const c = compareYears(data, '2026', '2026-06-30');
    expect(c?.sameDay).toBe(true);
    expect(c?.lines.find((l) => l.label === 'Collected')).toEqual({ label: 'Collected', now: 1000, before: 400 });
  });
  it('uses the whole year before for a past year, and is null with nothing to compare', () => {
    expect(compareYears(data, '2026', '2027-01-05')?.lines.find((l) => l.label === 'Collected')?.before).toBe(1300);
    expect(compareYears(data, '2025', '2026-06-30')).toBeNull();
  });
});

describe('climb order and refresh gap', () => {
  const rows = [
    { ...row, climbId: 'a', net: 500, outstanding: 0, verified: 500 },
    { ...row, climbId: 'b', net: -100, outstanding: 900, verified: 100, cancelled: true },
    { ...row, climbId: 'c', net: 50, outstanding: 300, verified: 800 },
  ];
  it('sorts by a money column, cancelled still last', () => {
    expect(sortClimbs(rows, 'date').map((c) => c.climbId)).toEqual(['a', 'c', 'b']);
    expect(sortClimbs(rows, 'net').map((c) => c.climbId)).toEqual(['c', 'a', 'b']);
    expect(sortClimbs(rows, 'outstanding').map((c) => c.climbId)).toEqual(['c', 'a', 'b']);
    expect(sortClimbs(rows, 'verified').map((c) => c.climbId)).toEqual(['c', 'a', 'b']);
  });
  it('blocks a refresh within 5 minutes of the last update', () => {
    expect(refreshTooSoon(1_000_000, 1_000_000 + 4 * 60_000)).toBe(true);
    expect(refreshTooSoon(1_000_000, 1_000_000 + 6 * 60_000)).toBe(false);
    expect(refreshTooSoon(0, 5)).toBe(false);
  });
});

describe('events that are not climbs', () => {
  const outing = { entryId: 'e1', title: 'Tree planting', date: '2026-12-09', live: true, expenses: 700, budget: 500 };
  it('counts their expenses by month, by year and in the CSV', () => {
    const f = toFinance({ climbs: [row], events: [{ ...outing, expenses: 700, extra: 1 }, { entryId: 'old', date: '2024-01-01' }] });
    expect(f.events[0]).toEqual(outing);
    expect(financeYears(f)).toEqual(['2026', '2024']);
    const without = monthly([row], [])[0];
    expect(monthly([row], [], undefined, [outing])[0]).toMatchObject({ expenses: without.expenses + 700, net: without.net - 700 });
    const data = { ...f, events: [outing, { ...outing, date: '2025-02-01', expenses: 50 }] };
    expect(compareYears(data, '2026', '2027-01-01')?.lines.find((l) => l.label === 'Expenses')).toEqual({ label: 'Expenses', now: row.expenses + 700, before: 50 });
    const [head, , line] = financeCsv([row], [], [outing]).split('\r\n').map((l) => l.split(','));
    expect(line).toHaveLength(head.length);
    expect(line.join()).toContain('Tree planting');
  });
});
