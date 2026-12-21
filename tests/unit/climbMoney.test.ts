import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { feeCollection, moneyCheck } from '../../src/frontend/data/climbMoney';

const fees = [{ label: 'Guide', amount: '600', selected: true }, { label: 'Van', amount: '400', selected: true }];
const reg = (id: string, d: Record<string, unknown>) => toAdminReg(id, { name: id, status: 'confirmed', feeBreakdown: fees, ...d });

describe('climb money cards', () => {
  it('splits verified money less refunds across fee lines by price', () => {
    const rows = [
      reg('a', { payments: [{ amount: 500, status: 'verified' }], paymentStatus: 'verified' }),
      reg('b', { payments: [{ amount: 1000, status: 'verified' }, { amount: 300, status: 'submitted' }], refunds: [{ amount: 500 }], paymentStatus: 'submitted' }),
      reg('c', { status: 'cancelled' }), // nothing paid, not active: left out
    ];
    expect(feeCollection(rows)).toEqual([{ label: 'Guide', expected: 1200, collected: 600 }, { label: 'Van', expected: 800, collected: 400 }]);
  });

  it('keeps a cancelled registration that still holds money', () => {
    const rows = [reg('c', { status: 'cancelled', payments: [{ amount: 1000, status: 'verified' }], paymentStatus: 'verified' })];
    expect(feeCollection(rows)[0]).toEqual({ label: 'Guide', expected: 600, collected: 600 });
  });

  it('totals money by review state and flags overpaid and mismatched rows', () => {
    const rows = [
      reg('over', { payments: [{ amount: 1200, status: 'verified' }], paymentStatus: 'verified' }),
      reg('stale', { payments: [{ amount: 200, status: 'verified' }, { amount: 100, status: 'rejected' }], paymentStatus: 'submitted' }),
      reg('ok', { payments: [{ amount: 300, status: 'submitted' }], refunds: [{ amount: 0.1 }], paymentStatus: 'submitted' }),
    ];
    const c = moneyCheck(rows);
    expect(c).toMatchObject({ verified: 1400, awaiting: 300, rejected: 100, refunds: 0.1 });
    expect(c.overpaid.map((o) => [o.reg.id, o.credit])).toEqual([['over', 200]]);
    expect(c.mismatched.map((m) => [m.reg.id, m.stored, m.actual])).toEqual([['stale', 'submitted', 'verified']]);
  });
});
