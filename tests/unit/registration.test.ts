import { buildRegistrationDoc, feeLines, feeTotal, initialForm, prefillForm, validateRegistration, type FeeItem } from '../../src/frontend/data/registration';

const fees: FeeItem[] = [
  { label: 'Guide Fee', amount: '1500', note: '', optional: false, isGuestFee: false },
  { label: 'Guest Fee', amount: '450', note: '', optional: true, isGuestFee: true },
  { label: 'Van', amount: '800', note: '', optional: true, isGuestFee: false },
  { label: 'Env Fee', amount: 'TBA', note: '', optional: false, isGuestFee: false },
];
const filled = { ...initialForm(), fullName: 'Ana Cruz', mobile: '0917', ecName: 'B', ecMobile: '0918', ecRelationship: 'Sister', waiverAgreed: true, privacyConsent: true, sigName: 'Ana Cruz' };

describe('registration', () => {
  it('prefers the saved account name while preserving anything already typed', () => {
    expect(prefillForm(initialForm(), { fullName: ' Account Name ' }, 'Login Name').form.fullName).toBe('Account Name');
    expect(prefillForm({ ...initialForm(), fullName: 'Typed Name' }, { fullName: 'Account Name' }, 'Login Name').form.fullName).toBe('Typed Name');
    expect(prefillForm(initialForm(), {}, 'Login Name').form.fullName).toBe('Login Name');
  });

  it('requires contact, emergency contact, waiver, signature and privacy consent', () => {
    expect(Object.keys(validateRegistration(initialForm())).sort()).toEqual(['ecMobile', 'ecName', 'ecRelationship', 'fullName', 'mobile', 'privacyConsent', 'sigName', 'waiverAgreed'].sort());
    expect(validateRegistration(filled)).toEqual({});
    expect(validateRegistration({ ...filled, sigName: 'Al' }).sigName).toMatch(/at least 3/);
  });

  it('charges the guest fee to guests only and optional fees only when ticked', () => {
    const guest = feeLines(fees, 'joiner', { Van: true });
    expect(guest.map((l) => l.selected)).toEqual([true, true, true, true]);
    const member = feeLines(fees, 'member', {});
    expect(member.map((l) => l.selected)).toEqual([true, false, false, true]);
    expect(feeTotal(guest)).toEqual({ total: 2750, tba: true });
    expect(feeTotal(member)).toEqual({ total: 1500, tba: true });
  });

  it('builds a doc the rules accept from a member: pending, unpaid, own email, signed waiver', () => {
    const doc = buildRegistrationDoc({ id: 'c1', title: 'Mt. Pulag', dateLabel: 'Nov 20–22', location: 'Benguet' }, { uid: 'u1', email: 'a@x.com' }, { ...filled, fullName: ' Ana Cruz ' }, fees, 'NOW');
    expect(doc).toMatchObject({
      climbId: 'c1', userId: 'u1', email: 'a@x.com', name: 'Ana Cruz', status: 'pending', paymentStatus: 'unpaid', payments: [], amountPaid: null,
      memberType: 'joiner', waiverSigned: true, waiverSignedName: 'Ana Cruz', privacyNoticeVersion: '2026-10-18', createdAt: 'NOW',
      emergencyContact: { name: 'B', mobile: '0918', relationship: 'Sister' },
    });
    expect(doc).not.toHaveProperty('verifiedAt');
    expect(doc.feeBreakdown).toHaveLength(4);
  });
});

describe('registering with guests', () => {
  const ok = { ...initialForm(), fullName: 'Ana', mobile: '1', ecName: 'B', ecMobile: '2', ecRelationship: 'Sister', waiverAgreed: true, sigName: 'Ana', privacyConsent: true };
  it('needs each guest’s name and birthdate', () => {
    expect(validateRegistration({ ...ok, guests: [{ name: 'Mia' }] }, '2026-12-12').guests).toMatch(/date of birth/);
    expect(validateRegistration({ ...ok, guests: [{ name: 'Mia', dateOfBirth: '2018-01-01' }] }, '2026-12-12')).toEqual({});
  });
  it('stores trimmed guests only when there are any', () => {
    const climb = { id: 'c', title: 'T', dateLabel: '', location: '' };
    const user = { uid: 'u', email: 'a@b.c' };
    expect(buildRegistrationDoc(climb, user, ok, [], 0)).not.toHaveProperty('guests');
    expect(buildRegistrationDoc(climb, user, { ...ok, guests: [{ name: ' Mia ', dateOfBirth: '2018-01-01', relationship: 'Daughter' }] }, [], 0).guests)
      .toEqual([{ name: 'Mia', dateOfBirth: '2018-01-01', relationship: 'Daughter' }]);
  });
});

describe('med cert when paying (old app medCertNeededForPayment)', () => {
  it('asks only who owes a flagged climbing fee, and only without one on file', async () => {
    const { medCertNeededForPayment: need } = await import('../../src/frontend/data/requiredDocs');
    const fees = [{ label: 'Climb', requiresMedCert: true }, { label: 'Van' }];
    expect(need(['medicalCert'], fees, [], ['Van'])).toBe(false);
    expect(need(['medicalCert'], fees, [], ['Climb'])).toBe(true);
    expect(need(['medicalCert'], fees, ['medicalCertUpload'], ['Climb'])).toBe(false);
    expect(need(['medicalCert'], [{ label: 'Van' }], [], ['Van'])).toBe(true); // none flagged: everyone
    expect(need([], fees, [], ['Climb'])).toBe(false);
  });
});
