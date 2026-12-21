import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { treasury, treasuryCsv, treasuryTotals } from '../../src/frontend/data/treasury';

const reg = (id: string, d: Record<string, unknown>) => toAdminReg(id, { climbId: 'c1', climbTitle: 'Mt. Pulag', climbDate: 'Nov 20', ...d });

describe('treasurer summary', () => {
  it('totals expected, verified, in review and outstanding per climb, and counts optional services', () => {
    const fees = (van: boolean) => [{ label: 'Guide', amount: '1000', selected: true }, { label: 'Van', amount: '500', optional: true, selected: van }];
    const [c] = treasury([
      reg('a', { status: 'confirmed', feeBreakdown: fees(true), payments: [{ amount: 1500, status: 'verified' }] }),
      reg('b', { status: 'pending', feeBreakdown: fees(false), payments: [{ amount: 400, status: 'submitted' }, { amount: 100, status: 'rejected' }] }),
      reg('x', { status: 'cancelled', feeBreakdown: fees(true) }),
    ]);
    expect(c).toMatchObject({ climbId: 'c1', people: 2, expected: 2500, verified: 1500, inReview: 400, outstanding: 1000, services: [['Van', 1]] });
  });

  it('counts legacy receipts only when there is no itemized payment history', () => {
    const [climb] = treasury([
      reg('a', { amountPaid: 125, paymentStatus: 'verified' }),
      reg('b', { amountPaid: 50 }),
      reg('c', { amountPaid: 400, paymentStatus: 'verified', payments: [{ amount: 20, status: 'submitted' }] }),
    ]);
    expect(climb).toMatchObject({ verified: 125, inReview: 70 });
  });

  it('sums active balances individually after refunds and does not offset them with other receipts', () => {
    const feeBreakdown = [{ label: 'Guide', amount: '100', selected: true }];
    const [climb] = treasury([
      reg('a', { feeBreakdown, payments: [{ amount: 180, status: 'verified' }] }),
      reg('b', { feeBreakdown, payments: [{ amount: 100, status: 'verified' }, { amount: 30, status: 'submitted' }], refunds: [{ amount: 30 }] }),
      reg('c', { feeBreakdown, status: 'cancelled', payments: [{ amount: 100, status: 'verified' }] }),
    ]);
    expect(climb).toMatchObject({ outstanding: 30, verified: 380, inReview: 30 });
  });

  it('totals every climb and exports a CSV', () => {
    const climbs = treasury([
      reg('a', { status: 'confirmed', feeBreakdown: [{ label: 'Guide', amount: '1000', selected: true }], payments: [{ amount: 400.1, status: 'verified' }] }),
      reg('b', { climbId: 'c2', climbTitle: 'Mt. Apo', status: 'pending', feeBreakdown: [{ label: 'Guide', amount: '800', selected: true }], payments: [{ amount: 0.2, status: 'verified' }] }),
    ]);
    expect(treasuryTotals(climbs)).toEqual({ people: 2, expected: 1800, verified: 400.3, inReview: 0, outstanding: 1399.7 });
    expect(treasuryCsv(climbs).split('\n')[0]).toContain('Outstanding');
  });
});
