import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { byPickup, sheetRows, sheetTotals } from '../../src/frontend/data/climbDaySheet';

describe('climb-day sheet', () => {
  it('lists pending + confirmed by name with emergency, health, waiver and balance', () => {
    const regs = [
      toAdminReg('b', { name: 'Ben', status: 'confirmed', guests: [{ name: 'Jo' }, { name: '' }], mobile: '0917', emergencyContact: { name: 'Mia', relationship: 'Sister', mobile: '0918' }, medicalConditions: 'Asthma',
        waiverSigned: true, waiverSignedName: 'Ben R', feeBreakdown: [{ label: 'Guide', amount: '1000', selected: true }], amountPaid: 1000 }),
      toAdminReg('a', { name: 'Ana', status: 'pending', feeBreakdown: [{ label: 'Guide', amount: '1000', selected: true }], donation: { cashPledge: 200, inKind: 'books', payWithFees: false } }),
      toAdminReg('x', { name: 'Zed', status: 'cancelled' }),
    ];
    const rows = sheetRows(regs);
    expect(rows.map((r) => r.name)).toEqual(['Ana', 'Ben']);
    expect(rows[1]).toMatchObject({ status: 'confirmed', guests: ['Jo', 'Guest 2 (name missing)'], emergency: 'Mia (Sister) 0918', medical: 'Asthma', waiver: 'signed: Ben R', balance: 0 });
    expect(rows[0]).toMatchObject({ status: 'pending', guests: [], waiver: 'NOT signed', balance: 1000, pledge: '₱200 cash on the day · books' });
    expect(sheetTotals(rows)).toEqual({ people: 4, confirmed: 3, pending: 1, withMedical: 1, unsignedWaivers: 1, certificates: 0, owing: 1 });
  });

  it('lists finisher certificates ordered, not medical ones', () => {
    const fee = (label: string, selected = true) => ({ label, amount: '100', selected });
    const rows = sheetRows([toAdminReg('a', { name: 'Ana', status: 'confirmed', feeBreakdown: [fee('Trail A - Certificate'), fee('Medical certificate'), fee('Trail B - Certificate', false), fee('Trail C - Certificate')], selfPaidFees: ['Trail C - Certificate'] })]);
    expect(rows[0].certificates).toEqual(['Trail A - Certificate', 'Trail C - Certificate']); // C: paid directly
    expect(sheetTotals(rows).certificates).toBe(2);
  });

  it('groups the roster by pickup point in the climb order, unassigned last', () => {
    const rows = sheetRows([
      toAdminReg('a', { name: 'Ana', status: 'confirmed', travel: 'van', pickupPoint: 'Cubao' }),
      toAdminReg('b', { name: 'Ben', status: 'pending' }),
      toAdminReg('c', { name: 'Cy', status: 'confirmed', travel: 'van', pickupPoint: 'Alabang' }),
      toAdminReg('d', { name: 'Di', status: 'confirmed', travel: 'van', pickupPoint: 'Lucena' }),
    ]);
    expect(rows.find((r) => r.id === 'a')?.pickup).toBe('Cubao');
    expect(byPickup(rows, ['Alabang', 'Cubao']).map((g) => [g.pickup, g.rows.map((r) => r.id)])).toEqual([
      ['Alabang', ['c']], ['Cubao', ['a']], ['Lucena', ['d']], ['', ['b']],
    ]);
  });
});
