import { describe, expect, it } from 'vitest';
import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { transportPlan } from '../../src/frontend/data/transport';

const van = { label: 'Transportation (van)', amount: '800', optional: true, selected: true };
const reg = (id: string, status: string, fees: object[], pickupPoint?: string) =>
  toAdminReg(id, { name: id, status, feeBreakdown: [{ label: 'Registration', amount: '300', optional: false, selected: true }, ...fees], ...(pickupPoint ? { pickupPoint } : {}) });

describe('transportPlan', () => {
  const regs = [
    reg('ana', 'confirmed', [van], 'Cubao'),
    reg('ben', 'pending', [van]),
    reg('cy', 'confirmed', [{ ...van, selected: false }]),
    reg('dee', 'cancelled', [van], 'Cubao'),
    reg('eli', 'waitlisted', [van], 'Gone point'),
  ];

  it('groups live riders by pickup point and counts the rest as own transport', () => {
    const plan = transportPlan(regs, ['Cubao', 'Buendia']);
    expect(plan.riders.map((r) => r.id)).toEqual(['ana', 'ben', 'eli']);
    expect(plan.groups.map((g) => [g.name, g.riders.map((r) => r.id)])).toEqual([['Cubao', ['ana']], ['Buendia', []]]);
    expect(plan.unset.map((r) => r.id)).toEqual(['ben', 'eli']);
    expect(plan.own).toBe(1);
  });

  it('has no riders when no transport fee is ticked', () => {
    expect(transportPlan([reg('cy', 'confirmed', [])], ['Cubao']).riders).toEqual([]);
  });
});
