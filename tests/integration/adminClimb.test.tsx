import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { announceExpenses } from '../../src/frontend/data/expensesSaved';
import { renderAt } from '../helpers';
import App from '../../src/frontend/App';
import { toAdminReg } from '../../src/frontend/data/adminRegistrations';

const svc = vi.hoisted(() => ({ groups: [] as string[], type: 'minor', role: 'admin', paymentStatus: 'submitted', legacyPayment: false, reviews: [] as unknown[][], statuses: [] as string[][], notes: [] as string[][], walkIns: [] as unknown[][] }));
const loadExpenses = vi.hoisted(() => vi.fn(async () => [{ label: 'Permit', amount: 300 }]));
const refunds = vi.hoisted(() => [] as { amount: number }[]);
const recordRefund = vi.hoisted(() => vi.fn<(reg: { id: string }, amount: number, note: string, requestId: string) => Promise<void>>().mockResolvedValue(undefined));
const ana = () => toAdminReg('r1', { name: 'Ana Cruz', email: 'ana@x.com', status: 'pending', memberType: 'joiner', climbId: 'c1', climbTitle: 'Mt. Pulag',
  refunds: [...refunds],
  ...(svc.legacyPayment ? { paymentStatus: svc.paymentStatus } : { payments: [{ amount: 800, status: svc.paymentStatus, proofs: [{ url: 'https://x/r.jpg', fileName: 'r.jpg' }] }] }), amountPaid: 800,
  feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }] });
const ben = () => toAdminReg('r2', { name: 'Ben Reyes', email: 'ben@x.com', status: 'confirmed', climbId: 'c2', climbTitle: 'Mt. Apo' });
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'tl@x.com', role: svc.role, groups: svc.groups } }) }));
vi.mock('../../src/frontend/services/adminRegistrations', () => ({
  climbRegistrations: async () => [ana(), toAdminReg('r3', { name: 'Ben Reyes', status: 'pending', climbId: 'c1', climbTitle: 'Mt. Pulag', guests: [{ name: 'Jo Reyes' }] })],
  recentRegistrations: async () => [ana(), ben()],
  reviewRegistrationPayment: async (reg: { id: string }, index: number, status: string) => { svc.reviews.push([reg.id, index, status]); },
  setRegistrationStatus: async (id: string, status: string) => { svc.statuses.push([id, status]); },
  setAdminNotes: async (id: string, notes: string) => { svc.notes.push([id, notes]); },
  addWalkIn: async (...args: unknown[]) => { svc.walkIns.push(args); },
  recordRefund,
  recordManualPayment: async (reg: { id: string }, amount: number, note: string, verified: boolean) => { svc.notes.push(['manual', reg.id, String(amount), note, String(verified)]); },
  setNoShow: async (reg: { id: string }, v: boolean) => { svc.notes.push(['noshow', reg.id, String(v)]); },
  splitPayment: async (payer: { id: string }, _index: number, shares: { reg: { id: string }; amount: number }[]) => { svc.notes.push(['split', payer.id, shares[0].reg.id, String(shares[0].amount)]); },
  applyBulk: async (steps: { reg: { id: string } }[], action: string) => { svc.statuses.push(...steps.map((st) => [st.reg.id, action])); },
}));
vi.mock('../../src/frontend/services/expenses', () => ({
  loadExpenses,
  saveExpenses: async (id: string, items: unknown[]) => { svc.notes.push(['expenses', id, JSON.stringify(items)]); },
}));
vi.mock('../../src/frontend/services/climbPrivate', () => ({ loadClimbPayTo: async () => null, clearClimbPayTo: async () => undefined, loadClimbPrivateRaw: async () => ({}), saveClimbPrivate: async () => undefined }));
vi.mock('../../src/frontend/services/reviewsFromFeedback', () => ({
  climbFeedback: async () => [{ id: 'c1_u1', name: 'Ana', rating: 5, comments: 'Great climb', published: false }, { id: 'c1_u2', name: 'Ben', rating: 3, comments: '', published: false }],
  setReviewPublished: async (f: { id: string }, _c: string, _t: string, published: boolean) => { svc.notes.push(['review', f.id, String(published)]); },
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  climbLoader: async (id: string) => id === 'waiting' ? new Promise<never>(() => undefined) : ({
    id, title: 'Mt. Pulag', type: svc.type, status: 'open', location: 'Benguet', startDate: new Date(Date.now() + 864e6),
    itinerary: [{ day: 'Day 1', entries: [{ time: '06:00', activity: 'Briefing at the jump-off' }] }, { day: 'Day 2', entries: [{ time: '04:00', activity: 'Start summit trek' }] }],
    officers: [{ role: 'Team Leader', name: 'Sam Santos' }], pickupPoints: ['Cubao'],
  }),
  climbsLoader: () => async () => null, announcementsLoader: () => async () => null, loadSettings: async () => null,
  loadSurveys: async () => null, loadOfficers: async () => null, loadCurrentOfficers: async () => null,
}));

const wait = { timeout: 5000 };

describe('admin: registrations', () => {
  afterEach(() => { refunds.length = 0; });
  beforeEach(() => Object.assign(svc, { groups: [], type: 'minor', role: 'admin', paymentStatus: 'submitted', legacyPayment: false, reviews: [], statuses: [], notes: [], walkIns: [] }));

  it('prints the multi-day climb plan and field roster together', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    try {
      renderAt('/admin/climbs/c1/sheet');
      expect(await screen.findByText('Start summit trek', {}, wait)).toBeInTheDocument();
      for (const text of ['Briefing at the jump-off', 'Cubao', /Sam Santos/, 'Ana Cruz']) {
        expect(screen.getByText(text)).toBeInTheDocument();
      }
      const guest = screen.getByRole('row', { name: /Jo Reyes.*Guest of Ben Reyes.*Pending/ });
      expect(within(guest).getByLabelText('Present: Jo Reyes')).toBeInTheDocument();
      expect(within(guest).getByText(/verify guest requirements separately/)).toBeInTheDocument();
      expect(screen.getByText(/^Printed .* \(Manila\)/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
      expect(print).toHaveBeenCalledOnce();
    } finally {
      print.mockRestore();
    }
  });

  it.each(['', '/sheet'])('clears the previous climb while navigating to another climb%s', async (suffix) => {
    render(
      <MemoryRouter initialEntries={[`/admin/climbs/c1${suffix}`]}>
        <Link to={`/admin/climbs/waiting${suffix}`}>Switch climb</Link>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: /Mt. Pulag/ }, wait)).toBeInTheDocument();
    await screen.findAllByText('Ana Cruz', {}, wait);
    fireEvent.click(screen.getByRole('link', { name: 'Switch climb' }));
    expect(await screen.findByText('Checking your sign-in…', {}, wait)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: /Mt. Pulag/ })).not.toBeInTheDocument();
    expect(screen.queryAllByText('Ana Cruz')).toHaveLength(0);
  });

  it('lists a climb’s registrants, verifies a payment, changes status, saves notes', async () => {
    renderAt('/admin/climbs/c1');
    expect((await screen.findAllByText('Ana Cruz', {}, wait))[0]).toBeInTheDocument(); // also listed under balances due
    expect(screen.getByText('To review').closest('li')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'View receipt 1' })).toBeInTheDocument(); // opens in a modal, fetched signed in
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await vi.waitFor(() => expect(svc.reviews).toEqual([['r1', 0, 'verified']]));
    await vi.waitFor(() => expect(screen.getByLabelText('Status for Ana Cruz')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Status for Ana Cruz'), { target: { value: 'confirmed' } });
    await vi.waitFor(() => expect(svc.statuses).toEqual([['r1', 'confirmed']]));
    await vi.waitFor(() => expect(screen.getByLabelText('Status for Ana Cruz')).toBeEnabled()); // reload done
    fireEvent.change(screen.getByLabelText('Notes on Ana Cruz'), { target: { value: 'Paid cash balance' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save notes' }));
    await vi.waitFor(() => expect(svc.notes).toEqual([['r1', 'Paid cash balance']]));
    expect(screen.getByRole('button', { name: 'Download confidential CSV', description: /not an LGU manifest/i })).toBeEnabled();
  });

  it('lists member ratings and publishes one with comments as a review', async () => {
    svc.notes = [];
    renderAt('/admin/climbs/c1?tab=report');
    expect(await screen.findByText(/average 4 of 5/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Publish as review' })).toHaveLength(1); // Ben left no comment
    fireEvent.click(screen.getByRole('button', { name: 'Publish as review' }));
    await vi.waitFor(() => expect(svc.notes).toContainEqual(['review', 'c1_u1', 'true']));
  });

  it('adds a walk-in with cash received', async () => {
    renderAt('/admin/climbs/c1');
    fireEvent.click(await screen.findByRole('button', { name: 'Register a member or guest' }, wait));
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the participant’s name.');
    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Carlo' } });
    fireEvent.change(screen.getByLabelText('Cash received (₱, optional)'), { target: { value: '1500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    await vi.waitFor(() => expect(svc.walkIns).toHaveLength(1));
    const [climb, walkIn, recorder] = svc.walkIns[0] as [{ id: string; title: string }, { name: string; cash: string }, string];
    expect(climb).toMatchObject({ id: 'c1', title: 'Mt. Pulag' });
    expect(walkIn).toMatchObject({ name: 'Carlo', cash: '1500' });
    expect(recorder).toBe('tl@x.com');
  });

  it('searches and filters all registrations', async () => {
    renderAt('/admin/registrations');
    expect(await screen.findByText('Ben Reyes', {}, wait)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search name, email, mobile or climb'), { target: { value: 'pulag' } });
    expect(screen.queryByText('Ben Reyes')).not.toBeInTheDocument();
    expect(screen.getAllByText('Ana Cruz')[0]).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search name, email, mobile or climb'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'confirmed' } });
    expect(screen.queryAllByText('Ana Cruz')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Download CSV (1)' })).toBeEnabled();
  });

  it.each(['/admin/climbs/c1', '/admin/climbs/c1/sheet'])('keeps the roster private on %s', async (path) => {
    svc.role = 'member';
    renderAt(path);
    expect(await screen.findByText(/Admins only/, {}, wait)).toBeInTheDocument();
    expect(screen.queryAllByText('Ana Cruz')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Print or save as PDF' })).not.toBeInTheDocument();
  });

  it('records a refund and shows net funds after expenses', async () => {
    recordRefund.mockClear().mockImplementationOnce(async (_reg, amount) => {
      refunds.push({ amount });
      throw new Error('Response lost');
    });
    svc.paymentStatus = 'verified';
    renderAt('/admin/climbs/c1');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Record refund' }, wait))[0]);
    fireEvent.change(screen.getByLabelText('Refund amount (₱)'), { target: { value: '800.01' } });
    expect(screen.getByRole('button', { name: 'Save refund' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Refund amount (₱)'), { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'GCash 123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save refund' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not saved: Response lost'); // inside the modal
    const requestId = recordRefund.mock.calls[0][3];
    expect(requestId).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save refund' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save refund' }));
    await vi.waitFor(() => expect(recordRefund).toHaveBeenNthCalledWith(2, expect.objectContaining({ id: 'r1' }), 800, 'GCash 123', requestId));
    fireEvent.click(screen.getByRole('link', { name: 'Money' })); // net funds live on the Money tab
    expect(await screen.findByText(/− expenses ₱300 =/, {}, wait)).toBeInTheDocument();
  });

  it('records money received outside the app in a modal', async () => {
    renderAt('/admin/climbs/c1');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Record payment' }, wait))[0]);
    const dialog = screen.getByRole('dialog', { name: /Record payment/ });
    expect(within(dialog).getByRole('button', { name: 'Save payment' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Amount received (₱)'), { target: { value: '500' } });
    fireEvent.change(within(dialog).getByLabelText('Note'), { target: { value: 'cash at jump-off' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save payment' }));
    await vi.waitFor(() => expect(svc.notes).toContainEqual(['manual', 'r1', '500', 'cash at jump-off', 'true']));
  });

  it('includes verified legacy receipts in climb net funds', async () => {
    svc.legacyPayment = true;
    svc.paymentStatus = 'verified';
    renderAt('/admin/climbs/c1?tab=money');
    const heading = await screen.findByText('Expenses and net funds', { selector: 'strong' }, wait);
    await vi.waitFor(() => expect(heading.closest('summary')).toHaveTextContent('net ₱500'));
  });

  it('blocks expense saves after a failed load and restores saved costs on retry', async () => {
    loadExpenses.mockRejectedValueOnce(new Error('Connection lost'));
    renderAt('/admin/climbs/c1?tab=money');
    const summary = await screen.findByText('Expenses and net funds', {}, { timeout: 2000 });
    fireEvent.click(summary);
    expect(await screen.findByText(/expenses: Connection lost/)).toHaveAttribute('role', 'alert');
    expect(screen.queryByRole('button', { name: 'Save expenses' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading expenses' }));
    expect(await screen.findByDisplayValue('Permit')).toBeInTheDocument();
    expect(screen.getByDisplayValue('300')).toBeInTheDocument();
    act(() => announceExpenses('climbExpenses', 'c1', [{ label: 'Boat', amount: 450 }])); // saved in Edit climb
    expect(screen.getByDisplayValue('Boat')).toBeInTheDocument();
    fireEvent.change(screen.getByDisplayValue('Boat'), { target: { value: 'Boat hire' } });
    act(() => announceExpenses('climbExpenses', 'c1', []));
    expect(screen.getByDisplayValue('Boat hire')).toBeInTheDocument(); // typed rows aren't lost
  });

  it('shows the saved amounts after its own save, however they were typed', async () => {
    renderAt('/admin/climbs/c1?tab=money');
    fireEvent.click(await screen.findByText('Expenses and net funds', {}, wait));
    fireEvent.change(await screen.findByLabelText('Spent (₱), row 1'), { target: { value: '1,250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save expenses' }));
    expect(await screen.findByDisplayValue('1250')).toBeInTheDocument();
    expect(screen.getByText(/− expenses ₱1,250/)).toBeInTheDocument();
  });

  it('rejects a negative cost instead of saving it as positive', async () => {
    renderAt('/admin/climbs/c1?tab=money');
    fireEvent.click(await screen.findByText('Expenses and net funds', {}, wait));
    fireEvent.change(await screen.findByLabelText('Spent (₱), row 1'), { target: { value: '-300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save expenses' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/row 1.*positive/i);
    expect(svc.notes).toEqual([]);
  });

  it('splits the page into Registrations, Money, Logistics and Post-climb report, opening on Registrations', async () => {
    renderAt('/admin/climbs/c1');
    const tabs = await screen.findByRole('navigation', { name: 'Climb sections' }, wait);
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual([expect.stringMatching(/^Registrations \(\d+\)$/), 'Money', 'Logistics', 'Post-climb report']);
    expect(within(tabs).getByRole('link', { name: /^Registrations/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Expenses and net funds')).not.toBeInTheDocument();
  }, 15000);

  it('asks in a dialog before rejecting a payment', async () => {
    renderAt('/admin/climbs/c1');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Reject' }, wait))[0]);
    expect(svc.reviews).toEqual([]);
    expect(screen.getByRole('dialog', { name: /^Reject payment/ })).toHaveTextContent('won’t count as paid');
    fireEvent.click(screen.getByRole('button', { name: 'Reject payment' }));
    await vi.waitFor(() => expect(svc.reviews).toEqual([['r1', 0, 'rejected']]));
  });

  it('splits a payment onto another registrant', async () => {
    renderAt('/admin/climbs/c1');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Split' }, wait))[0]);
    fireEvent.change(screen.getByLabelText('Split to'), { target: { value: 'r3' } });
    fireEvent.change(screen.getByLabelText('Split amount (₱)'), { target: { value: '400' } });
    fireEvent.click(screen.getByRole('button', { name: 'Move share' }));
    await vi.waitFor(() => expect(svc.notes).toContainEqual(['split', 'r1', 'r3', '400']));
  });

  it('applies one action to selected registrants after listing each change', async () => {
    renderAt('/admin/registrations');
    await screen.findByText('Ben Reyes', {}, wait);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all on this page' }));
    expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('2 selected');
    fireEvent.click(screen.getByRole('button', { name: 'Review 2…' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Ana Cruz · Mt. Pulag: pending → confirmed');
    expect(dialog).toHaveTextContent('Unchanged: Ben Reyes'); // already confirmed
    fireEvent.click(screen.getByRole('button', { name: 'Confirm 1' }));
    await vi.waitFor(() => expect(svc.statuses).toEqual([['r1', 'confirmed']]));
  });

  it('lets TCom manage a Training record but not a climb (ADR 0020)', async () => {
    Object.assign(svc, { role: 'member', groups: ['tcom'], type: 'training' });
    renderAt('/admin/climbs/c1');
    expect((await screen.findAllByText('Ana Cruz', {}, wait)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('link', { name: 'Money' }));
    expect(await screen.findByText('Expenses and net funds', {}, wait)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Logistics' }));
    expect(screen.queryByText(/Contacts \(/)).not.toBeInTheDocument(); // admin-only panels hidden
  }, 15000);

  it('keeps TCom out of a climb', async () => {
    Object.assign(svc, { role: 'member', groups: ['tcom'], type: 'minor' });
    renderAt('/admin/climbs/c1');
    expect(await screen.findByText(/Admins only/, {}, wait)).toBeInTheDocument();
    expect(screen.queryByText('Ana Cruz')).not.toBeInTheDocument();
  });
});
