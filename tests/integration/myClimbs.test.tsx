import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openNotifications } from '../../src/frontend/lib/notificationsModal';
import { renderAt } from '../helpers';
import { toMyClimb } from '../../src/frontend/data/myClimbs';

const svc = vi.hoisted(() => ({ cancelled: [] as string[][], rows: [] as unknown[], payments: [] as unknown[], docs: [] as unknown[][], details: [] as unknown[][], verified: true, resent: 0, calendar: [] as unknown[], climbs: [] as unknown[] }));
vi.mock('../../src/frontend/services/firebaseEnv', async (original) => ({ ...(await original<object>()), registrationEnabled: false, writesEnabled: true }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'ana@x.com', role: 'member', emailVerified: svc.verified } }) }));
vi.mock('../../src/frontend/services/auth', async (original) => ({ ...(await original<object>()), resendVerification: async () => { svc.resent += 1; } }));
vi.mock('../../src/frontend/services/registrations', () => ({
  myRegistrations: async () => svc.rows,
  cancelRegistration: async (id: string, reason: string) => { svc.cancelled.push([id, reason]); },
  updateMyDetails: async (id: string, x: unknown) => { svc.details.push([id, x]); },
  setMyPledge: async (id: string, p: unknown) => { svc.details.push(['pledge', id, p]); },
  setMyChoices: async (id: string, lines: unknown) => { svc.details.push(['choices', id, lines]); },
}));
vi.mock('../../src/frontend/services/notifications', () => ({
  myNotifications: async () => [{ id: 'n1', title: 'Payment verified', message: '₱800 for Mt. Pulag', link: '/climbs/soon', read: false, createdAt: 0 },
    { id: 'n2', title: 'Registration received', message: '', link: '/account/climbs', read: true, createdAt: 0 }],
  markRead: async (ids: string[]) => { svc.details.push(['read', ids]); },
}));
vi.mock('../../src/frontend/services/feedback', () => ({
  myRating: async () => null,
  rateClimb: async (r: unknown) => { svc.details.push(['rating', r]); },
}));
vi.mock('../../src/frontend/services/uploads', () => ({
  submitPayment: async (p: unknown) => { svc.payments.push(p); },
  submitDocument: async (...args: unknown[]) => { svc.docs.push(args); },
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  climbLoader: async (id: string) => ({ id, title: id, status: 'open', startDate: new Date(Date.now() + (id === 'past' ? -864e6 : 864e6)),
    ...(id === 'training' && { type: 'training', paymentDueDate: '2027-01-20' }),
    ...(id === 'cancelled-training' && { type: 'training', status: 'cancelled' }),
    gcashName: 'MMS Treasury', gcashNumber: '0917 000 0000', requiresMedicalCert: id === 'soon', fees: [{ label: 'Guide', amount: '1500' }, { label: 'Van', amount: '600', optional: true }], donationDrive: { enabled: id === 'soon', beneficiary: 'Sitio School', suggestedItems: 'Notebooks' } }),
  climbsLoader: () => async () => null, announcementsLoader: () => async () => null, loadSettings: async () => null,
  loadSurveys: async () => null, loadOfficers: async () => null, loadCurrentOfficers: async () => null,
  entriesLoader: () => async () => svc.calendar, loadClimbLog: async () => svc.climbs,
}));

const receipt = new File(['x'], 'receipt.jpg', { type: 'image/jpeg' });

describe('My Climbs with writes enabled and new intake paused', () => {
  beforeEach(() => {
    Object.assign(svc, { cancelled: [], payments: [], docs: [], details: [], verified: true, resent: 0, calendar: [], climbs: [] });
    svc.rows = [
      toMyClimb('r1', { climbId: 'soon', climbTitle: 'Mt. Pulag', status: 'pending', mobile: '0917', emergencyContact: { name: 'Ben', mobile: '0918', relationship: 'Brother' }, paymentStatus: 'unpaid', amountPaid: 200, feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }] }),
      toMyClimb('r2', { climbId: 'past', climbTitle: 'Mt. Apo', name: 'Ana Cruz', status: 'confirmed', paymentStatus: 'verified', amountPaid: 900, feeBreakdown: [{ label: 'Guide', amount: '900', selected: true }] }),
    ];
  });

  it('shows linked Training speakers and officers even without a registration', async () => {
    svc.rows = [];
    const dates = { date: '2027-01-20', kind: 'training', hike: '1' };
    const speakers = JSON.stringify([{ uid: 'u1', name: 'Ana', topic: 'Navigation' }]);
    const officers = [{ uid: 'u1', name: 'Ana', role: 'Team Leader' }];
    svc.calendar = [
      { id: 'field-day', title: 'Field day', data: { ...dates, speakers, officers: JSON.stringify(officers) } },
      { id: 'removed', title: 'Removed session', data: { ...dates, speakers, removed: '1' } },
      { id: 'namesake', title: 'Unlinked session', data: { ...dates, speakers: JSON.stringify([{ name: 'Ana' }]) } },
      { id: 'other', title: 'Non-training talk', data: { ...dates, kind: 'event', speakers } },
    ];
    const climb = { type: 'training', status: 'open', startDate: new Date('2027-02-03'), officers };
    svc.climbs = [
      { ...climb, id: 'training', title: 'Training hike' },
      { ...climb, id: 'draft', status: 'draft', title: 'Draft hike' },
      { ...climb, id: 'open', type: 'minor', title: 'Open hike' },
    ];
    renderAt('/account/climbs');
    const assignments = within(await screen.findByRole('region', { name: 'Training assignments' }));
    expect(assignments.getByRole('link', { name: 'Training hike' })).toHaveAttribute('href', '/climbs/training');
    expect(assignments.getByRole('link', { name: 'Field day' })).toHaveAttribute('href', expect.stringMatching(/^\/events\/\d{4}-\d\d-\d\d-.*field-day$/));
    expect(assignments.getByText('Speaker: Navigation')).toBeVisible();
    expect(assignments.getAllByText('Team Leader')).toHaveLength(2);
    expect(assignments.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText('No registrations yet.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Send payment|Cancel registration/ })).not.toBeInTheDocument();
  });

  it('keeps existing registration actions available when new intake is paused', async () => {
    renderAt('/account/climbs');
    expect(await screen.findByRole('button', { name: 'Cancel registration' })).toBeVisible();
    expect(screen.queryByText(/Payments, document uploads and cancellations are unavailable/)).not.toBeInTheDocument();
  });

  it('shows balances and cancels only climbs not yet over', async () => {
    renderAt('/account/climbs');
    expect(await screen.findByRole('link', { name: 'Mt. Pulag' }, { timeout: 5000 })).toHaveAttribute('href', '/climbs/soon');
    expect(screen.getByText(/Balance ₱1,300/)).toBeInTheDocument();
    expect((await screen.findAllByText(/Please pay by/, {}, { timeout: 5000 })).length).toBeGreaterThan(0);
    expect(screen.getByText(/Balance ₱0/)).toBeInTheDocument();
    const buttons = await screen.findAllByRole('button', { name: 'Cancel registration' });
    expect(buttons).toHaveLength(1); // Mt. Apo is over
    fireEvent.click(buttons[0]);
    expect(screen.getByText(/draft, pending officer approval/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Reason (optional)'), { target: { value: 'Sick' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    await vi.waitFor(() => expect(svc.cancelled).toEqual([['r1', 'Sick']]));
  });

  it('restores payment actions after a refund without counting rejected or double-counting submitted payments', async () => {
    svc.rows = [toMyClimb('r1', {
      climbId: 'soon', status: 'confirmed', amountPaid: 1500,
      feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }],
      payments: [{ amount: 1500, status: 'verified' }, { amount: 50, status: 'submitted' }, { amount: 100, status: 'rejected' }],
      refunds: [{ amount: 200 }],
    })];
    renderAt('/account/climbs');
    expect(await screen.findByText(/Balance ₱150$/)).toBeVisible();
    expect(await screen.findByText('Pay your balance below.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send payment' })).toBeVisible();
  });

  it('sends a payment with its receipt, only where a balance is due', async () => {
    renderAt('/account/climbs');
    expect(await screen.findByText('MMS Treasury', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Send payment' })).toHaveLength(1); // Mt. Apo is paid
    fireEvent.click(screen.getByRole('button', { name: 'Send payment' }));
    expect(await screen.findByText('Enter the amount you paid, in pesos.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Amount paid (₱)'), { target: { value: '1,300' } });
    fireEvent.change(screen.getByLabelText(/^Receipt/), { target: { files: [receipt] } });
    fireEvent.click(screen.getByRole('button', { name: 'Send payment' }));
    expect(await screen.findByText(/Attach your medical certificate/)).toBeInTheDocument(); // the climb needs one, none on file
    fireEvent.change(screen.getByLabelText(/^Medical certificate \(required/), { target: { files: [receipt] } });
    fireEvent.click(screen.getByRole('button', { name: 'Send payment' }));
    await vi.waitFor(() => expect(svc.payments).toHaveLength(1));
    expect(svc.docs[0]?.slice(3, 5)).toEqual(['medical-cert-uploads', 'medicalCertUpload']);
    expect(svc.payments[0]).toMatchObject({ registrationId: 'r1', climbId: 'soon', uid: 'u1', amount: 1300, previousPaid: 200, files: [receipt] });
  });

  it('keeps payment history without soliciting a replacement payment for cancelled Training', async () => {
    svc.rows = [{ ...toMyClimb('r3', {
      climbId: 'cancelled-training', status: 'confirmed', payments: [{ amount: 1500, status: 'verified' }],
      feeBreakdown: [{ label: 'Field fee', amount: '1500', selected: true }], refunds: [{ amount: 500 }],
    }), trainingFees: [] }];
    renderAt('/account/climbs');
    expect(await screen.findByText(/Training record is cancelled/)).toBeVisible();
    expect(screen.getByText('Payments (1)')).toBeVisible();
    expect(screen.queryByText(/Please pay by|Pay your balance below|Send payment/)).toBeNull();
  });

  it('keeps recorded Training payments without asking for payment when current pricing is unavailable', async () => {
    svc.rows = [{
      ...toMyClimb('r3', {
        climbId: 'training', climbTitle: 'Training intake', status: 'pending', amountPaid: 200,
        feeBreakdown: [{ label: 'Recorded fee', amount: '1500', selected: true }],
        payments: [{ amount: 200, status: 'verified' }],
      }),
      pricingUnavailable: true,
    }];
    renderAt('/account/climbs');
    expect(await screen.findByText(/fees recorded on your registration, not a current quote/)).toBeVisible();
    await waitFor(() => expect(screen.getByText('Payments (1)')).toBeVisible());
    expect(screen.getByText(/Balance at recorded prices ₱1,300/)).toBeVisible();
    expect(await screen.findByText('Contact an officer for current payment instructions.')).toBeVisible(); // shows once the climb has loaded
    expect(screen.queryByText(/Please pay by|Pay your balance below/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send payment' })).not.toBeInTheDocument();
  });

  it('saves what you are paying for as a draft, no receipt', async () => {
    renderAt('/account/climbs');
    fireEvent.click(await screen.findByLabelText(/^Van/, {}, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await vi.waitFor(() => expect(svc.details[0]).toEqual(['choices', 'r1', [
      { label: 'Guide', amount: '1500', optional: false, selected: true }, { label: 'Van', amount: '600', optional: true, selected: true }]]));
    expect(svc.payments).toEqual([]);
  });

  it('uploads a required document', async () => {
    renderAt('/account/climbs');
    fireEvent.change(await screen.findByLabelText('Upload Medical certificate', {}, { timeout: 5000 }), { target: { files: [receipt] } });
    await vi.waitFor(() => expect(svc.docs[0]?.slice(0, 6)).toEqual(['r1', 'soon', 'u1', 'medical-cert-uploads', 'medicalCertUpload', receipt])); // 7th: progress callback
  });

  it('edits details after registering', async () => {
    renderAt('/account/climbs');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Edit my details' }, { timeout: 5000 }))[0]); // Mt. Pulag
    expect(screen.getByLabelText('Emergency contact name')).toHaveValue('Ben');
    fireEvent.change(screen.getByLabelText('Emergency contact mobile'), { target: { value: '0999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await vi.waitFor(() => expect(svc.details).toEqual([['r1', { mobile: '0917', ecName: 'Ben', ecMobile: '0999', ecRelationship: 'Brother', medicalConditions: '' }]]));
  });

  it('asks unverified email accounts to verify, and resends the link', async () => {
    svc.verified = false;
    renderAt('/account/climbs');
    expect(await screen.findByText(/Please verify ana@x.com/, {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resend the link' }));
    expect(await screen.findByText(/Sent\. Check your inbox/)).toBeInTheDocument();
    expect(svc.resent).toBe(1);
  });

  it('lists notifications and marks them read', async () => {
    renderAt('/account/climbs');
    await screen.findByRole('heading', { name: 'How was the climb?' }, { timeout: 5000 });
    act(() => openNotifications());
    expect(await screen.findByText('1 new', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Payment verified' })).toHaveAttribute('href', '/climbs/soon');
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await vi.waitFor(() => expect(svc.details).toContainEqual(['read', ['n1']]));
  });

  it('rates a climb after it is over, once', async () => {
    renderAt('/account/climbs');
    expect(await screen.findByRole('heading', { name: 'How was the climb?' }, { timeout: 5000 })).toBeInTheDocument(); // Mt. Apo is over
    fireEvent.click(screen.getByRole('button', { name: 'Send rating' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Pick 1 to 5 stars.');
    fireEvent.click(screen.getByLabelText('4 ★'));
    fireEvent.change(screen.getByLabelText('Comments (optional)'), { target: { value: 'Great trail' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send rating' }));
    expect(await screen.findByText('You rated this climb 4 / 5. Thank you!')).toBeInTheDocument();
    expect(svc.details).toEqual([['rating', { climbId: 'past', climbTitle: 'Mt. Apo', uid: 'u1', name: 'Ana Cruz', rating: 4, comments: 'Great trail' }]]);
  });

  it('pledges a donation to the climb’s drive', async () => {
    renderAt('/account/climbs');
    fireEvent.click(await screen.findByRole('button', { name: 'Pledge a donation' }, { timeout: 5000 }));
    expect(screen.getByText('Needed: Notebooks')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Cash (₱, optional)'), { target: { value: '300' } });
    fireEvent.change(screen.getByLabelText('Items I’ll bring (optional)'), { target: { value: '5 notebooks' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save pledge' }));
    await vi.waitFor(() => expect(svc.details).toEqual([['pledge', 'r1', { cashPledge: 300, inKind: '5 notebooks', payWithFees: true }]]));
  });

  it('welcomes first-time members once and shows the climb log', async () => {
    localStorage.removeItem('mms.welcomed');
    renderAt('/account/climbs');
    expect(await screen.findByRole('heading', { name: 'Welcome to My Climbs' }, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('heading', { name: 'Welcome to My Climbs' })).not.toBeInTheDocument();
    expect(localStorage.getItem('mms.welcomed')).toBe('1');
    expect(screen.getByText('Climb log')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Mt. Apo' }, { timeout: 5000 })).toBeInTheDocument();
  });
});
