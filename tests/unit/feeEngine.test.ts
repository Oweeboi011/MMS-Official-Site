// Ported from mms-open-climbs tests/unit/registrationFees, guests and selfPaid tests: same money, same answers.
import { contextOf, expectedFees, feeItems, sponsoredItems, groupsFromDoc, groupsToDoc, itemLabel, selfPaidItems, type FeeContext, type FeeReg } from '../../src/frontend/data/feeEngine';
import { ageOn, guestOwesFee, seatsFor } from '../../src/frontend/data/guests';
import type { FeeItem } from '../../src/frontend/data/registration';
import { getExpectedTotal, getSponsoredTotal, owesNothing } from '../../src/backend/functions/src/paymentMath.js';

const fee = (label: string, amount: string, extra: Partial<FeeItem> = {}): FeeItem => ({ label, amount, note: '', optional: false, isGuestFee: false, ...extra });
const base = [fee('Registration Fee', '500'), fee('Transportation Fee', '300', { optional: true }), fee('Guest Fee', '450', { optional: true, isGuestFee: true })];
const ctx = (fees = base, groups = {}): FeeContext => ({ fees, startIso: '2026-12-12', groups });
const total = (reg: Partial<FeeReg>, c = ctx()) => expectedFees({ id: 'r', ...reg }, c).total;
const picked = (...labels: string[]) => labels.map((label) => ({ label, selected: true }));

describe('expected fees (current climb fees)', () => {
  it('counts required fees, ticked extras at today’s amounts, and the guest fee for joiners only', () => {
    expect(total({ memberType: 'member' })).toBe(500);
    expect(total({ memberType: 'joiner' })).toBe(950);
    expect(total({ memberType: 'member', feeBreakdown: picked('Transportation Fee') })).toBe(800);
    expect(total({ feeBreakdown: [{ label: 'Registration Fee', amount: 'TBA', selected: true }] })).toBe(500); // TBA filled in later
    expect(total({}, ctx([...base, fee('Environmental Fee', '100')]))).toBe(600); // fee added after sign-up
  });

  it('sums the stored snapshot when the climb has no fees (deleted climb)', () => {
    expect(total({ feeBreakdown: [{ label: 'A', amount: '200', selected: true }, { label: 'B', amount: '50', selected: false }] }, ctx([]))).toBe(200);
  });

  it('charges an enrolled trainee the same private Training fees in the browser and Finance', () => {
    const fees = [
      fee('Venue', '1500'), fee('Course materials', '325', { traineesOnly: true }),
      fee('Equipment rental', '200', { traineesOnly: true, optional: true }), fee('Guest fee', '450', { isGuestFee: true }),
    ];
    const trainee = { id: 'trainee', memberType: 'member', feeBreakdown: picked('Guest fee') };
    expect(expectedFees(trainee, { ...ctx(fees), training: true }).total).toBe(1825);
    expect(getExpectedTotal(trainee, { type: 'training', fees }, {})).toBe(1825);
  });

  it('charges listed officers every line but trainees-only, and speakers only the lines marked for them', () => {
    const fees = [fee('Transport', '800'), fee('Food', '400', { speakersPay: true }), fee('Course materials', '325', { traineesOnly: true }), fee('Rental', '200', { optional: true })];
    const climb = { type: 'training', fees, officers: [{ role: 'Team leader', name: 'Ana', uid: 'u-ana' }, { role: 'Speaker: Knots', name: 'Ben', uid: 'u-ben' }] };
    const c = contextOf(climb);
    const cases: [string, number][] = [['u-trainee', 1525], ['u-ana', 1200], ['u-ben', 400]];
    for (const [userId, owed] of cases) {
      const reg = { id: userId, userId, memberType: 'member' };
      expect(expectedFees(reg, c).total).toBe(owed);
      expect(getExpectedTotal(reg, climb, {})).toBe(owed);
    }
    expect(expectedFees({ id: 'b', userId: 'u-ben', feeBreakdown: picked('Rental') }, c).total).toBe(600); // availed add-on
    for (const [staffRole, owed] of [['officer', 1200], ['speaker', 400]] as const) { // registered from a session, not on the record
      const reg = { id: 'n', userId: 'u-new', memberType: 'member', staffRole };
      expect(expectedFees(reg, c).total).toBe(owed);
      expect(getExpectedTotal(reg, climb, {})).toBe(owed);
      expect(expectedFees(reg, contextOf({ ...climb, type: 'minor' })).total).toBe(1525); // trainings only
      const guest = { ...climb, fees: [...fees, fee('Guest', '500', { isGuestFee: true })] }; // staff never pay it
      expect(expectedFees({ ...reg, memberType: 'joiner' }, contextOf(guest)).total).toBe(owed);
      expect(getExpectedTotal({ ...reg, memberType: 'joiner' }, guest, {})).toBe(owed);
    }
  });
});

it('charges a member joining a Training every line but trainees-only, with or without an account', () => {
  const fees = [fee('Transport', '800'), fee('Course', '4500', { traineesOnly: true }), fee('Guest', '500', { isGuestFee: true })];
  const climb = { type: 'training', fees, officers: [{ role: 'Lead', uid: 'u-ana' }] };
  for (const userId of ['u-new', '']) {
    for (const [memberType, owed] of [['member', 800], ['joiner', 1300]] as const) {
      const reg = { id: 'j', userId, memberType, staffRole: 'joining' };
      expect(expectedFees(reg, contextOf(climb)).total).toBe(owed);
      expect(getExpectedTotal(reg, climb, {})).toBe(owed);
    }
  }
});

describe('sponsored Training fees (ADR 0027)', () => {
  const line = (amount: string, extra: Partial<FeeItem>) => fee(Object.keys(extra)[0], amount, { speakersPay: true, ...extra });
  const fees = [line('100', { sponsorTrainees: true, sponsoredBy: 'MMS funds' }), line('20', { sponsorSpeakers: true }), line('3', { sponsorTcom: true }), line('0.5', { sponsorExecom: true })];
  const climb = { type: 'training', fees, officers: [{ role: 'Lead', uid: 'lead' }] };
  const all = 123.5;

  it('frees each group from its own lines only, the same in the browser and on the server', () => {
    const cases: [Partial<FeeReg>, number][] = [
      [{}, 100], [{ staffRole: 'speaker' }, 20], [{ staffRole: 'officer' }, 0], [{ userId: 'lead' }, 0], [{ staffRole: 'joining' }, 0],
      [{ staffRole: 'officer', committees: ['tcom'] }, 3], [{ userId: 'lead', committees: ['execom', 'tcom'] }, 3.5],
      [{ staffRole: 'speaker', committees: ['execom'] }, 20.5], [{ committees: ['bot'] }, 100],
    ];
    for (const [part, covered] of cases) {
      const reg = { id: 'r', userId: 'u', memberType: 'member', ...part };
      expect(expectedFees(reg, contextOf(climb)).total).toBe(all - covered);
      expect(getExpectedTotal(reg, climb, {})).toBe(all - covered);
      expect(getSponsoredTotal(reg, climb, {})).toBe(covered);
    }
    expect(sponsoredItems({ id: 'r' }, contextOf(climb))).toMatchObject([{ label: 'sponsorTrainees', sponsoredBy: 'MMS funds' }]);
  });

  it('covers a ticked add-on, keeps the guest fee, and never applies to climbs', () => {
    const mixed = [fee('Rope', '300', { optional: true, sponsorTrainees: true }), fee('Guest', '450', { isGuestFee: true, sponsorTrainees: true })];
    const training = { type: 'training', fees: mixed };
    const reg = { id: 'r', memberType: 'joiner', feeBreakdown: picked('Rope') };
    expect(expectedFees(reg, contextOf(training)).total).toBe(450);
    expect(getExpectedTotal(reg, training, {})).toBe(450);
    expect(getSponsoredTotal({ id: 'r' }, training, {})).toBe(0); // not availed
    expect(expectedFees(reg, contextOf({ ...training, type: 'minor' })).total).toBe(750);
    expect(getExpectedTotal(reg, { ...training, type: 'minor' }, {})).toBe(750);
  });

  it('owes nothing once every line is sponsored', () => {
    const free = { type: 'training', fees: [fee('Venue', '500', { sponsorTrainees: true })] };
    expect(owesNothing({ id: 'r' }, free, {})).toBe(true);
    expect(owesNothing({ id: 'r', staffRole: 'joining' }, free, {})).toBe(false);
    expect(owesNothing({ id: 'r' }, null, {})).toBe(false);
  });
});

describe('guests', () => {
  const kid = { name: 'Mia', dateOfBirth: '2023-01-01' };
  const fees = [fee('Climb', '500'), fee('Transportation', '300', { optional: true, guestFreeUpToAge: 4 }), fee('Porter', '800', { optional: true, shareable: true })];

  it('owe per-person fees, skip ones free for their age, never shared units', () => {
    expect(ageOn('2023-01-01', '2026-12-12')).toBe(3);
    const reg = { id: 'r', memberType: 'member', guests: [kid, { name: 'Ben', age: 30 }], feeBreakdown: picked('Transportation', 'Porter') };
    expect(feeItems(reg, ctx(fees)).map(itemLabel)).toEqual(['Climb', 'Transportation', 'Porter', 'Climb — Mia', 'Climb — Ben', 'Transportation — Ben']);
    expect(guestOwesFee({ name: 'X' }, fees[1], '2026-12-12', true)).toBe(true); // unknown age: no exemption
  });

  it('skip fees an admin took off them', () => {
    const reg = { id: 'r', guests: [{ name: 'Ben', age: 30, excludedFees: ['Climb'] }] };
    expect(feeItems(reg, ctx(fees)).filter((i) => i.guestName)).toEqual([]);
  });

  it('take a seat each once confirmed', () => {
    expect(seatsFor({ status: 'confirmed', guests: [kid, kid] })).toBe(3);
    expect(seatsFor({ status: 'pending', guests: [kid] })).toBe(1);
  });
});

describe('service sharing', () => {
  const fees = [fee('Registration Fee', '500'), fee('Porter', '800', { optional: true, shareable: true })];
  const avail = (id: string) => ({ id, feeBreakdown: picked('Porter') });
  const groups = { Porter: [['a', 'b', 'c']] };

  it('splits one unit across the group to the centavo; solo pays it whole', () => {
    const porter = feeItems(avail('a'), ctx(fees, groups)).find((i) => i.label === 'Porter')!;
    expect(porter).toMatchObject({ amount: '266.67', unitAmount: '800', groupSize: 3 });
    expect(feeItems(avail('solo'), ctx(fees, groups)).find((i) => i.label === 'Porter')!.amount).toBe('800');
    expect(expectedFees(avail('a'), ctx(fees, groups)).total).toBeCloseTo(766.67, 2);
  });

  it('shares add back up to exactly the unit price', () => {
    const c = ctx([fee('Porter', '3500', { optional: true, shareable: true })], { Porter: [['x', 'y', 'z']] });
    const shares = ['x', 'y', 'z'].map((id) => Number(feeItems(avail(id), c)[0].amount));
    expect(shares).toEqual([1166.67, 1166.67, 1166.66]);
  });

  it('stores groups without nested arrays and reads both shapes', () => {
    expect(groupsToDoc([['a', 'b']])).toEqual([{ ids: ['a', 'b'] }]);
    expect(groupsFromDoc({ Porter: [{ ids: ['a', 'b'] }, ['c', 'd']] })).toEqual({ Porter: [['a', 'b'], ['c', 'd']] });
    expect(groupsFromDoc(undefined)).toEqual({});
  });
});

describe('fees paid directly (not to MMS)', () => {
  const fees = [fee('Climb', '100'), fee('Accomodation (Tent)', '300')];
  const reg = { id: 'r', selfPaidFees: ['Accomodation (Tent)'] };
  it('are not owed, but listed separately and kept for who takes part', () => {
    expect(expectedFees(reg, ctx(fees)).total).toBe(100);
    expect(expectedFees({ ...reg, selfPaidFees: [] }, ctx(fees)).total).toBe(400);
    expect(selfPaidItems(reg, ctx(fees)).map((i) => i.label)).toEqual(['Accomodation (Tent)']);
    expect(feeItems(reg, ctx(fees), true)).toHaveLength(2);
  });

  it('matches server totals for guest fees, family, current amounts and shared services', () => {
    const fees = [...base, fee('Porter', '1000', { optional: true, shareable: true })];
    const groups = { Porter: [['a', 'b', 'c']] };
    const priv = { serviceGroups: { Porter: [{ ids: ['a', 'b', 'c'] }] } };
    const registrations = [
      { id: 'a', memberType: 'member', feeBreakdown: [{ label: 'Guest Fee', selected: true }, { label: 'Porter', selected: true }], guests: [{ name: 'Guest', age: 30 }] },
      { id: 'b', memberType: 'joiner', feeBreakdown: [{ label: 'Guest Fee', selected: false }, { label: 'Porter', selected: true }] },
    ];
    for (const reg of registrations) {
      expect(getExpectedTotal(reg, { fees, startDate: '2026-12-12' }, priv)).toBeCloseTo(expectedFees(reg, ctx(fees, groups)).total, 3);
    }
  });
});
