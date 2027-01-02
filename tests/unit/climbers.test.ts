import { certificateCount, certificateLabels, groupByAccommodation, groupByTrail, guestsIn, selfPaidSummary, shareables, trailOf } from '../../src/frontend/data/climbers';
import type { FeeContext } from '../../src/frontend/data/feeEngine';
import { guestsProblem } from '../../src/frontend/data/guests';
import type { FeeItem } from '../../src/frontend/data/registration';
import { canJoinOnly, editForm, editPatch, feeDelta, guestFeeUnits, myCommittees, sponsorCommittees } from '../../src/frontend/data/regEdit';

const fee = (label: string, amount: string, extra: Partial<FeeItem> = {}): FeeItem => ({ label, amount, note: '', optional: false, isGuestFee: false, ...extra });
const ctx = (fees: FeeItem[], groups = {}): FeeContext => ({ fees, startIso: '2026-12-12', groups });
const pick = (...labels: string[]) => labels.map((label) => ({ label, selected: true }));

describe('who takes part (old utils/climbers)', () => {
  const fees = [fee('Mt. A - Guide Fee', '300', { optional: true }), fee('Mt. A - Certificate', '100', { optional: true }), fee('Mt. B - Guide Fee', '300', { optional: true }),
    fee('Accommodation (Tent)', '200', { optional: true }), fee('Porter', '800', { optional: true, shareable: true })];
  const c = ctx(fees, { Porter: [['a', 'b']] });
  const ana = { id: 'a', name: 'Ana', feeBreakdown: pick('Mt. A - Guide Fee', 'Mt. A - Certificate', 'Accommodation (Tent)', 'Porter'), selfPaidFees: ['Accommodation (Tent)'], guests: [{ name: 'Mia', age: 8, excludedFees: ['Mt. A - Guide Fee', 'Mt. A - Certificate'] }] };
  const ben = { id: 'b', name: 'Ben', feeBreakdown: pick('Mt. B - Guide Fee', 'Porter') };
  const cy = { id: 'c', name: 'Cy', feeBreakdown: pick('Porter') };
  const gone = { id: 'd', name: 'Dee', status: 'cancelled', feeBreakdown: pick('Porter') };
  const regs = [ana, ben, cy, gone];

  it('groups climbers by trail, flags certificates, keeps guests who climb', () => {
    expect(trailOf('Mt. A - Guide Fee')).toBe('Mt. A');
    const { trails, none } = groupByTrail(regs, c);
    expect(trails.map((t) => [t.title, t.regs.map((r) => r.name)])).toEqual([['Mt. A', ['Ana']], ['Mt. B', ['Ben']]]);
    expect(none.map((r) => r.name)).toEqual(['Cy']);
    expect(certificateCount(ana, c, certificateLabels(c, 'Mt. A'))).toBe(1);
    expect(guestsIn(ana, trails[0].labels)).toEqual([]); // Mia skips the climb
  });

  it('lists accommodation even when paid directly', () => {
    const { options, none } = groupByAccommodation(regs, c);
    expect(options[0].regs.map((r) => r.name)).toEqual(['Ana']);
    expect(none.map((r) => r.name)).toEqual(['Ben', 'Cy']);
  });

  it('counts units to book: groups in use + solo', () => {
    expect(shareables(regs, c)[0]).toMatchObject({ unitsNeeded: 2, groups: [['a', 'b']] });
    expect(shareables(regs, c)[0].solo.map((r) => r.name)).toEqual(['Cy']);
  });

  it('totals what parties pay directly', () => {
    expect(selfPaidSummary(regs, c)).toEqual({ rows: [{ label: 'Accommodation (Tent)', people: 2, total: 400, names: ['Ana'] }], total: 400 });
  });
});

describe('officer edit of a registration', () => {
  const fees = [fee('Climb', '500'), fee('Guest Fee', '450', { optional: true, isGuestFee: true }), fee('Van', '300', { optional: true }), fee('Mt. A - Guide', '200'), fee('Mt. A - Permit', '50')];
  const d = { name: 'Ana', memberType: 'joiner', feeBreakdown: pick('Climb') };

  it('rebuilds the fee choices and shows what the change does to the total', () => {
    const f = { ...editForm(d), memberType: 'member' as const, services: ['Van'] };
    expect(editPatch(d, ctx(fees), f, 'now').feeBreakdown.filter((x) => x.selected).map((x) => x.label)).toEqual(['Climb', 'Van', 'Mt. A - Guide', 'Mt. A - Permit']);
    expect(feeDelta('r', d, ctx(fees), f)).toEqual({ before: 1200, after: 1050 });
    expect(feeDelta('r', d, ctx(fees), editForm(d))).toBeNull();
  });

  it('lets an officer set the committee when a fee is sponsored for it', () => {
    const training = { ...ctx([fee('Venue', '500', { sponsorTcom: true })]), training: true };
    const d = { memberType: 'member', paymentStatus: 'unpaid', staffRole: 'officer' };
    expect(sponsorCommittees(d, training).map(([id]) => id)).toEqual(['tcom']);
    expect(sponsorCommittees(d, { ...training, training: false })).toEqual([]);
    const ticked = { ...editForm(d), committees: ['tcom'] };
    expect(feeDelta('r', d, training, ticked)).toEqual({ before: 500, after: 0 });
    expect(editPatch(d, training, ticked, 'now')).toMatchObject({ committees: ['tcom'], paymentStatus: 'none' });
    expect(editPatch(d, training, editForm(d), 'now')).not.toHaveProperty('committees');
    expect(myCommittees({ role: 'admin', groups: ['bot', 'tcom'] })).toEqual(['tcom']);
    expect(myCommittees({ role: 'member', groups: ['bot'] })).toEqual([]); // the rules would refuse it
  });

  it('offers Joining only when a fee is sponsored for trainees', () => {
    const training = { ...ctx([fee('Venue', '500', { sponsorTrainees: true })]), training: true };
    const d = { memberType: 'member' };
    expect(canJoinOnly(d, training)).toBe(true);
    expect(feeDelta('r', d, training, { ...editForm(d), joining: true })).toEqual({ before: 0, after: 500 });
  });

  it('lets an officer mark a Training registrant as joining only, and undo it', () => {
    const training = { ...ctx([fee('Transport', '800'), fee('Course', '4500', { traineesOnly: true })]), training: true, staff: { lead: 'officer' as const } };
    const trainee = { name: 'Ana', memberType: 'member', userId: 'a' };
    const joining = { ...trainee, staffRole: 'joining' };
    expect(feeDelta('r', trainee, training, { ...editForm(trainee), joining: true })).toEqual({ before: 5300, after: 800 });
    expect(editPatch(joining, training, { ...editForm(joining), joining: false }, 'now')).toMatchObject({ staffRole: '' });
    expect(editPatch({ ...trainee, staffRole: 'speaker' }, training, editForm(trainee), 'now')).not.toHaveProperty('staffRole');
    expect([trainee, joining, { ...trainee, userId: 'lead' }, { ...trainee, staffRole: 'speaker' }].map((d) => canJoinOnly(d, training))).toEqual([true, true, false, false]);
    const courseOnly = { ...training, fees: training.fees.slice(1) };
    const tick = (d: Record<string, unknown>, c = training) => editPatch(d, c, { ...editForm(d), joining: true }, 'now');
    expect(tick(trainee).feeBreakdown.map((x) => x.selected)).toEqual([true, false]);
    expect(tick(trainee)).toMatchObject({ paymentStatus: 'unpaid' });
    expect(tick(trainee, courseOnly)).toMatchObject({ paymentStatus: 'none' }); // owes nothing: not chased
    expect(tick({ ...trainee, paymentStatus: 'submitted' }, courseOnly)).not.toHaveProperty('paymentStatus');
    expect(editPatch({ ...joining, paymentStatus: 'none' }, courseOnly, { ...editForm(joining), joining: false }, 'now')).toMatchObject({ staffRole: '', paymentStatus: 'unpaid' });
    expect(canJoinOnly(trainee, { ...training, training: false })).toBe(false);
  });

  it('offers guest skips per trail and per fee; checks guest details', () => {
    expect(guestFeeUnits(ctx(fees)).map((u) => u.label)).toEqual(['Climb', 'Guest Fee', 'Van', 'Mt. A (climbing)']);
    expect(guestsProblem([{ name: '' }], '2026-12-12', true)).toMatch(/name/);
    expect(guestsProblem([{ name: 'Mia' }], '2026-12-12', true)).toMatch(/age/);
    expect(guestsProblem([{ name: 'Mia', age: 8 }], '2026-12-12', true)).toBe('');
  });
});
