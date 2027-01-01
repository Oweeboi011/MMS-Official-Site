import { describe, expect, it } from 'vitest';
import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { vansOf } from '../../src/frontend/data/climbPrivate';
import { feeItemsFromDoc } from '../../src/frontend/data/feeModel';
import { transportPlan } from '../../src/frontend/data/transport';
import { asksTravel, NO_TRAVEL, travelExtras, travelOf, travelOptions, travelPatch, travelValue } from '../../src/frontend/data/travel';

const line = { label: 'Transportation (van)', amount: '800', optional: true, selected: true };
const fees = feeItemsFromDoc([{ label: 'Entrance', amount: '190' }, { label: 'Transportation (van)', amount: '800', optional: true }, { label: 'Porter', amount: '500', optional: true }]);
const own = { ...NO_TRAVEL, ride: 'own' as const, seats: 3 };

describe('how someone gets there', () => {
  it('reads a ticked transport fee as the van, and an unticked one as no answer', () => {
    expect(travelOf({ feeBreakdown: [line], travel: 'own' })).toEqual({ ride: 'van', fee: line.label, seats: 0 });
    expect(travelOf({ feeBreakdown: [{ ...line, selected: false }], travel: 'van' }).ride).toBe('');
    expect(travelOf({}).ride).toBe('');
    expect(travelOf({ travel: 'van' }).ride).toBe('van'); // a van without a fee
    expect(travelOf({ travel: 'van' }, fees).ride).toBe(''); // a fee was added since: ask again
    expect(travelOf({ travel: 'own', seatsOffered: 99 })).toMatchObject({ ride: 'own', seats: 8 });
    expect(travelOf({ travel: 'unsure' }).ride).toBe('unsure');
  });

  it('asks on trainings and where a seat is sold, not when everyone pays for the van', () => {
    expect([asksTravel(false, fees), asksTravel(true, []), asksTravel(false, [])]).toEqual([true, true, false]);
    expect(asksTravel(true, feeItemsFromDoc([{ label: 'Transport', amount: '500' }]))).toBe(false);
    expect(travelOptions(fees).map((o) => o.label)).toEqual(['MMS van · Transportation (van) (₱800)', 'Own transport', 'Not sure yet']);
    expect(travelOptions(fees)[0].value).toBe(travelValue({ ride: 'van', fee: line.label, seats: 0 }));
  });

  it('keeps the fee in step with the answer and leaves other services alone', () => {
    const raw = { memberType: 'member', feeBreakdown: [line, { label: 'Porter', amount: '500', optional: true, selected: true }] };
    const saved = travelPatch(raw, fees, own) as { feeBreakdown: { label: string; selected: boolean }[] };
    expect(saved).toMatchObject({ travel: 'own', seatsOffered: 3 });
    expect(saved.feeBreakdown.filter((l) => l.selected).map((l) => l.label)).toEqual(['Entrance', 'Porter']);
    expect(travelOf(saved)).toEqual(own);
    expect(travelOf(travelPatch({}, fees, { ride: 'van', fee: line.label, seats: 0 })).ride).toBe('van');
    expect(travelPatch({}, [], own)).toEqual({ travel: 'own', seatsOffered: 3 });
    const dropped = feeItemsFromDoc([{ label: 'Entrance', amount: '190' }]); // the van's fee was removed after they ticked it
    expect(travelOf(travelPatch({ feeBreakdown: [line] }, dropped, own), dropped)).toEqual(own);
    expect(travelOf(travelPatch({ feeBreakdown: [line] }, dropped, { ...NO_TRAVEL, ride: 'van' }), dropped).ride).toBe('van');
    expect(travelExtras({ Porter: true, [line.label]: true }, own)).toEqual({ Porter: true });
  });
});

describe('transport plan', () => {
  const reg = (id: string, data: object) => toAdminReg(id, { name: id, status: 'confirmed', ...data });
  const vans = vansOf([{ id: 'v1', name: 'Van 1', seats: '2' }, { id: '', name: 'No id' }]);

  it('drops the pickup point of someone who no longer rides the van', () => {
    expect(reg('ana', { feeBreakdown: [line], pickupPoint: 'Cubao' }).pickup).toBe('Cubao');
    expect(reg('ana', { travel: 'own', pickupPoint: 'Cubao' }).pickup).toBe('');
  });

  it('counts people, not registrations, and warns when a van is over its seats', () => {
    const plan = transportPlan([
      reg('ana', { feeBreakdown: [line], vanId: 'v1', guests: [{ name: 'Kid' }, { name: 'Kid 2' }] }), reg('ben', { feeBreakdown: [line], vanId: 'gone' }),
      reg('cy', { travel: 'own', seatsOffered: 2, vanId: 'v1' }), reg('dee', { status: 'cancelled', feeBreakdown: [line], vanId: 'v1' }), reg('eli', {}),
    ], vans);
    expect(plan.people).toEqual({ van: 4, own: 1, unsure: 0, '': 1 });
    expect(plan.vans.map((l) => [l.riders.map((r) => r.id), l.people, l.over])).toEqual([[['ana'], 3, 1]]);
    expect([plan.seatsOffered, plan.unassigned]).toEqual([2, 1]);
  });
});
