import { canCancel, myClimbsSummary, newestFirst, beforeYouGo, nextSteps, progressSteps, toMyClimb } from '../../src/frontend/data/myClimbs';

const stamp = (ms: number) => ({ toMillis: () => ms });

describe('My Climbs rows', () => {
  it('totals the selected fees and labels status and payment', () => {
    const row = toMyClimb('r1', {
      climbId: 'c1', climbTitle: 'Mt. Pulag', climbDate: 'Nov 20–22', status: 'confirmed', paymentStatus: 'submitted', amountPaid: 500, createdAt: stamp(1),
      feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }, { label: 'Van', amount: '800', optional: true, selected: false }, { label: 'Env', amount: 'TBA', selected: true }],
    });
    expect(row).toMatchObject({ id: 'r1', climbId: 'c1', statusLabel: 'Confirmed', paymentLabel: 'Payment under review', total: 1500, tba: true, paid: 500 });
  });

  it('lets members cancel until the climb is over, never twice', () => {
    const row = toMyClimb('r', { status: 'pending' });
    expect(canCancel(row, false)).toBe(true);
    expect(canCancel(row, true)).toBe(false);
    expect(canCancel(toMyClimb('r', { status: 'cancelled' }), false)).toBe(false);
  });

  it('lists newest first', () => {
    const rows = [toMyClimb('a', { createdAt: stamp(1) }), toMyClimb('b', { createdAt: stamp(3) })];
    expect(newestFirst(rows).map((r) => r.id)).toEqual(['b', 'a']);
  });
});

describe('next steps and payment log', () => {
  const base = { climbId: 'c', feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }] };
  it('tells the member what to do next', () => {
    expect(nextSteps(toMyClimb('a', { ...base, status: 'pending' }), ['medicalCertUpload'])).toEqual(['Pay your balance below.', 'Upload 1 required document.']);
    expect(nextSteps(toMyClimb('b', { ...base, status: 'pending', amountPaid: 1500, payments: [{ amount: 1500, status: 'submitted' }] }), [])).toEqual(['Payment sent: officers will verify it.']);
    expect(nextSteps(toMyClimb('c', { ...base, status: 'confirmed', amountPaid: 1500, payments: [{ amount: 1500, status: 'verified' }] }), [])).toEqual(['You’re confirmed. See you at the pre-climb meeting.']);
    expect(nextSteps(toMyClimb('d', { ...base, status: 'waitlisted' }), [])).toEqual(['You’re on the waitlist: we’ll tell you if a slot opens.']);
    expect(nextSteps(toMyClimb('e', { ...base, status: 'cancelled' }), [])).toEqual([]);
  });

  it('keeps each payment with its verdict', () => {
    expect(toMyClimb('a', { payments: [{ amount: '500', status: 'rejected', note: 'blurry' }] }).payments).toEqual([{ amount: 500, status: 'rejected', note: 'blurry' }]);
  });

  it('totals what is still to pay on active registrations only', () => {
    const fee = (amount: string) => [{ label: 'Guide', amount, selected: true }];
    const rows = [
      toMyClimb('a', { status: 'confirmed', feeBreakdown: fee('1000'), payments: [{ amount: 400, status: 'verified' }] }),
      toMyClimb('b', { status: 'pending', feeBreakdown: fee('TBA') }),
      toMyClimb('c', { status: 'cancelled', feeBreakdown: fee('900') }),
    ];
    expect(myClimbsSummary(rows)).toEqual({ active: 2, toPay: 600, tba: true });
  });
});

describe('progress timeline', () => {
  const base = { climbId: 'c', feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }] };
  const done = (raw: Record<string, unknown>) => progressSteps(toMyClimb('a', { ...base, ...raw })).map((s) => s.done);
  it('moves from registered to confirmed as payments are sent and verified', () => {
    expect(done({ status: 'pending' })).toEqual([true, false, false, false]);
    expect(done({ status: 'pending', payments: [{ amount: 1500, status: 'submitted' }] })).toEqual([true, true, false, false]);
    expect(done({ status: 'pending', payments: [{ amount: 500, status: 'verified' }] })).toEqual([true, true, false, false]);
    expect(done({ status: 'confirmed', payments: [{ amount: 1500, status: 'verified' }] })).toEqual([true, true, true, true]);
  });
  it('counts a free climb as paid, names the waitlist step, and hides on cancelled registrations', () => {
    expect(done({ status: 'pending', feeBreakdown: [] })).toEqual([true, true, true, false]);
    expect(progressSteps(toMyClimb('a', { ...base, status: 'waitlisted' }))[3].label).toBe('Off the waitlist');
    expect(progressSteps(toMyClimb('a', { ...base, status: 'cancelled' }))).toEqual([]);
  });
});

describe('before you go', () => {
  const base = { climbId: 'c', status: 'confirmed', feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }] };
  const docs = [{ label: 'Medical certificate', uploadField: 'medicalCertUpload' }];
  it('ticks payment, documents and emergency contact for a confirmed climber', () => {
    expect(beforeYouGo(toMyClimb('a', base), docs).map((i) => i.done)).toEqual([false, false, false]);
    const ready = toMyClimb('a', { ...base, payments: [{ amount: 1500, status: 'verified' }], medicalCertUpload: { url: 'https://x.test/m.pdf' }, emergencyContact: { name: 'Ana', mobile: '0917' } });
    expect(beforeYouGo(ready, docs)).toEqual([{ label: 'Paid in full', done: true }, { label: 'Medical certificate', done: true }, { label: 'Emergency contact on file', done: true }]);
  });
  it('is empty until the slot is confirmed', () => {
    expect(beforeYouGo(toMyClimb('a', { ...base, status: 'pending' }), docs)).toEqual([]);
  });
});
