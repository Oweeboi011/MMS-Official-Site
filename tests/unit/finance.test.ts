import { canSeeFinance, financeFlags, financeYears, toFinance, totalsOf } from '../../src/frontend/data/finance';

const row = { climbId: 'c1', title: 'Pulag', date: '2026-12-05', cancelled: false, teamLeader: 'Cara', people: 2, expected: 2000, verified: 1500, inReview: 0, refunds: 0, expenses: 0, outstanding: 500, net: 1500, donations: 0 };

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
    expect(f).toEqual({ updatedAt: 5, climbs: [{ ...row, net: 0 }] });
    expect(toFinance(undefined)).toEqual({ updatedAt: 0, climbs: [] });
  });

  it('flags what needs a look', () => {
    expect(financeFlags(row, '2026-12-01')).toEqual([]);
    expect(financeFlags(row, '2026-12-06')).toEqual(['Unpaid after the climb']);
    expect(financeFlags({ ...row, cancelled: true }, '2026-12-06')).toEqual([]);
    expect(financeFlags({ ...row, inReview: 1, net: -1 }, '2026-12-01')).toEqual(['Payments to review', 'Spent more than collected']);
  });

  it('totals and lists years newest first', () => {
    const f = { updatedAt: 0, climbs: [row, { ...row, climbId: 'c2', date: '2025-03-01' }] };
    expect(financeYears(f)).toEqual(['2026', '2025']);
    expect(totalsOf(f.climbs)).toMatchObject({ verified: 3000, outstanding: 1000, people: 4 });
  });
});
