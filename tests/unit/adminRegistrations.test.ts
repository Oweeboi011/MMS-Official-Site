import { CSV_HEADERS, NO_FILTER, readRegFilter, writeRegFilter, derivePaymentStatus, emptyWalkIn, expensesTotal, filterRegs, manualPaymentPatch, matches, missingDocs, noShowPatch, refundPatch, refundedTotal, reviewPayment, summary, toAdminReg, type RegFilter, toCsv, walkInDoc, walkInProblem } from '../../src/frontend/data/adminRegistrations';

const pay = (amount: number, status = 'submitted', extra = {}) => ({ amount, proofs: [{ url: 'https://x/r.jpg', fileName: 'r.jpg' }], status, submittedAt: 1, ...extra });
const reg = toAdminReg('r1', {
  name: 'Ana', email: 'ana@x.com', mobile: '0917', memberType: 'joiner', status: 'pending', climbTitle: 'Mt. Pulag',
  payments: [pay(500, 'verified', { reviewedBy: 'old' }), pay(800)], amountPaid: 1300,
  feeBreakdown: [{ label: 'Guide', amount: '1300', selected: true }],
});

describe('admin registrations', () => {
  it('registers a picked account for the climb, a walk-in without one', () => {
    const climb = { id: 'c1', title: 'Pulag', dateLabel: 'Jan 10', location: 'Benguet' };
    const member = walkInDoc(climb, { ...emptyWalkIn(), uid: 'u9', name: 'Ana', email: 'Ana@X.com', memberType: 'member' }, 'tl', 'NOW', 'STAMP');
    expect(member).toMatchObject({ userId: 'u9', email: 'ana@x.com', memberType: 'member', adminNotes: 'Registered by an officer for this account.' });
    expect(walkInDoc(climb, { ...emptyWalkIn(), name: 'Carlo' }, 'tl', 'NOW', 'STAMP')).toMatchObject({ userId: null, addedByAdmin: true });
  });

  it('records money received outside the app as a new history entry, verified or awaiting review', () => {
    const tl = { name: 'tl@x.com', uid: 'a1' };
    const p = manualPaymentPatch(reg, 200, ' cash at jump-off ', true, tl, 'STAMP', 'NOW');
    expect(p.payments).toHaveLength(3);
    expect(p.payments[2]).toEqual({ amount: 200, proofs: [], submittedAt: 'STAMP', status: 'verified', recordedBy: 'tl@x.com', note: 'cash at jump-off' });
    expect(p).toMatchObject({ amountPaid: 1500, paymentStatus: 'submitted', verifiedAt: null }); // the 800 still waits
    const legacy = toAdminReg('r2', { name: 'Ben', status: 'confirmed', amountPaid: 300, paymentStatus: 'verified' });
    const q = manualPaymentPatch(legacy, 100, '', true, tl, 'STAMP', 'NOW');
    expect(q).toMatchObject({ amountPaid: 400, paymentStatus: 'verified', verifiedAt: 'NOW', verifiedBy: tl });
    expect(q.payments[0]).toMatchObject({ amount: 300, status: 'verified', note: 'Earlier payment' });
  });

  it('verifying the last open payment verifies the registration and stamps the reviewer', () => {
    const p = reviewPayment(reg, 1, 'verified', { name: 'tl@x.com', uid: 'a1' }, 'NOW');
    expect(p.paymentStatus).toBe('verified');
    expect(p.amountPaid).toBe(1300);
    expect(p.payments[0]).toMatchObject({ amount: 500, status: 'verified', reviewedBy: 'old' }); // untouched
    expect(p.payments[1]).toMatchObject({ amount: 800, status: 'verified', reviewedBy: 'tl@x.com' });
    expect(p.verifiedBy).toEqual({ name: 'tl@x.com', uid: 'a1' });
    expect(p.verifiedAt).toBe('NOW');
  });

  it('a rejected payment drops out of amountPaid', () => {
    const p = reviewPayment(reg, 1, 'rejected', { name: 'tl', uid: 'a1' }, 'NOW');
    expect(p.amountPaid).toBe(500);
    expect(p.paymentStatus).toBe('verified');
    expect(derivePaymentStatus([])).toBe('unpaid');
    expect(derivePaymentStatus([{ status: 'rejected' }])).toBe('rejected');
  });

  it('summarises statuses and open reviews', () => {
    expect(summary([reg])).toMatchObject({ pending: 1, toReview: 1, collected: 1300 });
    expect(summary([{ ...reg, raw: { ...reg.raw, guests: [{ name: 'Mia' }, { name: 'Leo' }] } }]).pending).toBe(3); // people, guests included
  });

  it('exports CSV with quotes escaped and formulas neutralised', () => {
    const evil = toAdminReg('r2', { name: '=HYPERLINK("http://x")', medicalConditions: 'says "hi"', status: 'confirmed' });
    const csv = toCsv([reg, evil]).split('\r\n');
    expect(csv[0]).toBe(CSV_HEADERS.map((h) => `"${h}"`).join(','));
    expect(csv[2]).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv[2]).toContain('"says ""hi"""');
    expect(csv[1]).toContain('"500 verified; 800 submitted"');
  });
});

describe('walk-ins and search', () => {
  const climb = { id: 'c1', title: 'Mt. Pulag', dateLabel: 'Nov 20', location: 'Benguet' };
  it('records a walk-in with no account, and cash as a verified payment', () => {
    const doc = walkInDoc(climb, { ...emptyWalkIn(), name: ' Carlo ', cash: '₱1,500' }, 'tl@x.com', 'NOW', 'STAMP');
    expect(doc).toMatchObject({ climbId: 'c1', userId: null, name: 'Carlo', status: 'confirmed', paymentStatus: 'verified', amountPaid: 1500, addedByAdmin: true, confirmedAt: 'NOW' });
    expect(doc.payments).toEqual([{ amount: 1500, proofs: [], submittedAt: 'STAMP', status: 'verified', recordedBy: 'tl@x.com', note: 'Cash, recorded by an officer' }]);
    expect(walkInDoc(climb, { ...emptyWalkIn(), name: 'D' }, 'x', 'NOW', 'S')).toMatchObject({ paymentStatus: 'unpaid', amountPaid: null, payments: [] });
    expect(walkInProblem(emptyWalkIn())).toMatch(/name/);
    expect(walkInProblem({ ...emptyWalkIn(), name: 'D', cash: 'abc' })).toMatch(/peso/);
  });

  it('matches name, email, mobile or climb, and status', () => {
    expect(matches(reg, 'ANA', '')).toBe(true);
    expect(matches(reg, 'pulag', 'pending')).toBe(true);
    expect(matches(reg, 'pulag', 'confirmed')).toBe(false);
    expect(matches(reg, 'apo', '')).toBe(false);
  });
});

describe('refunds, no-shows, expenses', () => {
  it('appends a refund without touching payments and totals refunds', () => {
    const r = toAdminReg('r', { refunds: [{ amount: 100 }], payments: [{ amount: 800, status: 'verified' }] });
    const p = refundPatch(r, 250.555, ' gcash ref 9 ', 'tl@x.com', 'STAMP', 'NOW');
    expect(p.refunds).toHaveLength(2);
    expect(p.refunds[1]).toMatchObject({ amount: 250.56, note: 'gcash ref 9', recordedBy: 'tl@x.com', refundedAt: 'STAMP' });
    expect(p).not.toHaveProperty('payments');
    expect(refundedTotal(toAdminReg('r2', { refunds: p.refunds }))).toBeCloseTo(350.56);
  });

  it('allows refunds only up to the remaining verified payment', () => {
    const r = toAdminReg('r', { refunds: [{ amount: 20.01 }], payments: [pay(60.03, 'verified'), pay(100), pay(50, 'rejected')] });
    expect(() => refundPatch(r, 40.03, '', 'tl', 'STAMP', 'NOW')).toThrow(/remaining verified/);
    expect(() => refundPatch(r, 0.001, '', 'tl', 'STAMP', 'NOW')).toThrow(/at least/);
    expect(refundPatch(r, 40.02, '', 'tl', 'STAMP', 'NOW').refunds).toHaveLength(2);
    const legacy = toAdminReg('old', { amountPaid: 50, paymentStatus: 'verified' });
    expect(refundPatch(legacy, 50, '', 'tl', 'STAMP', 'NOW').refunds).toHaveLength(1);
  });

  it('marks and clears a no-show as a flag', () => {
    expect(noShowPatch(true, 'tl', 'NOW')).toEqual({ noShow: true, noShowMarkedBy: 'tl', noShowMarkedAt: 'NOW', updatedAt: 'NOW' });
    expect(noShowPatch(false, 'tl', 'NOW')).toEqual({ noShow: false, noShowMarkedBy: null, noShowMarkedAt: null, updatedAt: 'NOW' });
    expect(expensesTotal([{ label: 'Permit', amount: 300 }, { label: 'Van', amount: 4500 }])).toBe(4800);
  });
});

describe('registration filters', () => {
  const climbs = new Map([['c1', { requires: { requiresMedicalCert: true } }]]);
  const make = (id: string, d: Record<string, unknown>) => toAdminReg(id, { climbId: 'c1', climbTitle: 'Mt. A', name: id, status: 'pending', paymentStatus: 'unpaid', ...d });
  const regs = [
    make('a', { paymentStatus: 'verified', medicalCertUpload: { url: 'https://x/m', fileName: 'm' } }),
    make('b', { climbId: 'c2' }),
    make('c', { paymentStatus: 'submitted', feeBreakdown: [{ label: 'Guide', amount: '500', selected: true }], amountPaid: 100 }),
    make('d', { status: 'cancelled' }),
  ];
  const ids = (f: Partial<RegFilter>) => filterRegs(regs, { ...NO_FILTER, ...f }, climbs).map((r) => r.id);

  it('narrows by climb, payment state and status together', () => {
    expect(ids({})).toEqual(['a', 'b', 'c', 'd']);
    expect(ids({ climb: 'c2' })).toEqual(['b']);
    expect(ids({ payment: 'submitted' })).toEqual(['c']);
    expect(ids({ payment: 'balance_due' })).toEqual(['c']);
    expect(ids({ status: 'cancelled' })).toEqual(['d']);
    expect(ids({ text: 'a', payment: 'verified' })).toEqual(['a']);
  });

  it('finds registrants who still owe a required document', () => {
    expect(missingDocs(regs[0], climbs.get('c1'))).toEqual([]);
    expect(missingDocs(regs[2], climbs.get('c1'))).toEqual(['Medical certificate']);
    expect(missingDocs(regs[3], climbs.get('c1'))).toEqual([]);
    expect(missingDocs(regs[1], undefined)).toEqual([]);
    expect(ids({ docs: 'missing' })).toEqual(['c']);
  });

  it('finds overpaid rows and stored statuses that disagree with the payments', () => {
    const more = [
      make('o', { feeBreakdown: [{ label: 'Guide', amount: '500', selected: true }], payments: [{ amount: 700, status: 'verified' }], paymentStatus: 'verified' }),
      make('m', { payments: [{ amount: 100, status: 'verified' }], paymentStatus: 'submitted' }),
    ];
    const pick = (payment: string) => filterRegs(more, { ...NO_FILTER, payment }, climbs).map((r) => r.id);
    expect(pick('overpaid')).toEqual(['o', 'm']); // m owes nothing (no fees) and paid 100
    expect(pick('mismatch')).toEqual(['m']);
  });

  it('reads filters back from the URL, dropping values the page does not offer', () => {
    const f = readRegFilter(new URLSearchParams('payment=overpaid&status=bogus&climb=c1&text=ana'), { payment: ['', 'overpaid'], status: ['', 'pending'] });
    expect(f).toEqual({ ...NO_FILTER, payment: 'overpaid', climb: 'c1', text: 'ana' });
    expect(writeRegFilter(f)).toEqual({ text: 'ana', climb: 'c1', payment: 'overpaid' });
  });
});
