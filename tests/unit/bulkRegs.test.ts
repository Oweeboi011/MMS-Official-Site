import { reviewPayment, toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { bulkPlan } from '../../src/frontend/data/bulkRegs';

const reg = (id: string, status: string, payments: { amount: number; status: string }[] = []) =>
  toAdminReg(id, { name: id, status, climbId: 'c1', climbTitle: 'Pulag', payments, amountPaid: 0 });

describe('bulk registration actions', () => {
  it('plans only real changes and lists the rest as unchanged', () => {
    const regs = [reg('a', 'pending'), reg('b', 'confirmed'), reg('c', 'waitlisted')];
    const { steps, skipped } = bulkPlan(regs, 'confirmed');
    expect(steps.map((s) => [s.reg.id, s.change])).toEqual([['a', 'pending → confirmed'], ['c', 'waitlisted → confirmed']]);
    expect(skipped.map((r) => r.id)).toEqual(['b']);
  });

  it('verifies every submitted payment of a registrant in one write', () => {
    const r = reg('a', 'pending', [{ amount: 500, status: 'submitted' }, { amount: 300, status: 'verified' }, { amount: 200, status: 'submitted' }]);
    const { steps, skipped } = bulkPlan([r, reg('b', 'pending')], 'paid');
    expect(steps).toMatchObject([{ change: 'verify 2 payments', payments: [0, 2] }]);
    expect(skipped.map((x) => x.id)).toEqual(['b']);
    const patch = reviewPayment(r, [0, 2], 'verified', { name: 'tl', uid: 'u' }, 'now');
    expect(patch.payments.map((p) => p.status)).toEqual(['verified', 'verified', 'verified']);
  });
});
