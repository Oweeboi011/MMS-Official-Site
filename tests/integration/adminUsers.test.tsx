import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const svc = vi.hoisted(() => ({ roles: [] as string[][], deleteFails: false, signIns: null as null | (() => Promise<never>) }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'me@x.com', role: 'admin', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/users', () => ({
  listUsers: async () => [
    { uid: 'a1', email: 'me@x.com', name: 'Me', role: 'admin', createdAt: Date.UTC(2026, 0, 5), addedBy: 'self', canEmailMembers: true, groups: ['bot'], membership: { accountType: 'member', stage: 'full', memberSince: 2015, memberNo: '' } },
    { uid: 'u2', email: 'ben@x.com', name: 'Ben', role: 'member', createdAt: 0, addedBy: 'a1', canEmailMembers: false, groups: [] },
    { uid: 'u3', email: 'cara@x.com', name: 'Cara', role: 'contributor', createdAt: 0, addedBy: 'a1', canEmailMembers: false, groups: ['tcom'], membership: { accountType: 'member', stage: 'full', memberSince: 2016, memberNo: '2016-042' } },
  ],
  updateProfile: async (uid: string, c: { name: string; email: string }) => { svc.roles.push(['profile', uid, c.name, c.email]); },
  userClimbs: async () => [{ id: 'r1', climbId: 'c1', title: 'Mt. Pulag', date: 'Nov 20-22', statusLabel: 'Confirmed' }],
  setRole: async (uid: string, role: string) => { svc.roles.push([uid, role]); },
  createAccount: async (email: string) => { svc.roles.push(['create', email]); return { uid: 'n1', emailSent: false }; },
  deleteAccount: async (uid: string) => {
    if (svc.deleteFails) throw new Error('Try later');
    svc.roles.push(['delete', uid]);
  },
  setGroups: async (uid: string, groups: string[]) => { svc.roles.push(['groups', uid, groups.join('+')]); },
  loadSignInInfo: async () => (svc.signIns ? svc.signIns() : [{ uid: 'u2', lastSignIn: Date.UTC(2026, 11, 20), methods: ['Google'], verified: false, disabled: false }]),
  setDisabled: async (uid: string, disabled: boolean) => { svc.roles.push(['disabled', uid, String(disabled)]); },
}));
vi.mock('../../src/frontend/services/siteData', () => ({
  MAX_ROWS: 200,
  listRows: async (spec: { where?: { value: string } }) => (spec.where?.value === 'u2'
    ? [{ id: 'o1', data: { body: 'execom', role: 'Treasurer', term: '2025–2027', current: true, uid: 'u2', name: 'Ben', order: 4 } }]
    : []),
  saveRow: async (_spec: unknown, id: string | null, v: Record<string, unknown>) => { svc.roles.push(['officer', String(id), String(v.uid), String(v.name), String(v.role), String(v.order)]); return 'o2'; },
  removeRow: async () => {},
}));

describe('admin: accounts and roles', () => {
  it('shows missing saved account or membership details without blocking edits', async () => {
    renderAt('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Me' }, { timeout: 5000 }));
    let dialog = screen.getByRole('dialog', { name: 'Me' });
    expect(within(dialog).getByText('Details to verify:').parentElement).toHaveTextContent('Details to verify: membership number.');
    fireEvent.click(within(dialog).getByRole('button', { name: /Membership/ }));
    expect(within(dialog).getByLabelText('Membership number')).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: 'Ben' }));
    dialog = screen.getByRole('dialog', { name: 'Ben' });
    expect(within(dialog).getByText('Details to verify:').parentElement).toHaveTextContent('Details to verify: account type.');
  });

  it('lists accounts, changes a role, and locks your own', async () => {
    renderAt('/admin/users');
    expect(await screen.findByText('ben@x.com', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('Role for me@x.com')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Role for ben@x.com'), { target: { value: 'admin' } });
    expect(svc.roles).toEqual([]); // admin needs a second click
    const ask = screen.getByRole('dialog', { name: 'Make Ben an admin?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(svc.roles).toEqual([]);
    fireEvent.change(screen.getByLabelText('Role for ben@x.com'), { target: { value: 'admin' } });
    fireEvent.click(screen.getByRole('button', { name: 'Make admin' }));
    await vi.waitFor(() => expect(svc.roles).toEqual([['u2', 'admin']]));
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'member' } }); // Standard: anyone not admin or contributor
    expect(screen.getByText('ben@x.com')).toBeInTheDocument();
    expect(screen.queryByText('me@x.com')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
    expect(screen.queryByText('ben@x.com')).not.toBeInTheDocument();
  });

  it('shows each person’s groups and content rights, read-only on the table', async () => {
    renderAt('/admin/users');
    expect(await screen.findByText('ben@x.com', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('All pages')).toBeInTheDocument();
    expect(screen.queryByText('No content rights')).not.toBeInTheDocument(); // nothing to say for a plain account
    expect(screen.queryByRole('group', { name: 'Groups for ben@x.com' })).not.toBeInTheDocument(); // edited in the account detail
  });

  it('shows the membership number in its own column', async () => {
    renderAt('/admin/users');
    expect(await screen.findByRole('columnheader', { name: 'Membership no.' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '2016-042' })).toBeInTheDocument();
  });

  it('shows sign-in details and disables sign-in once confirmed', async () => {
    svc.roles = [];
    renderAt('/admin/users');
    expect(await screen.findByText(/Last sign-in Dec 20, 2026 · Google · email not verified/, {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ben' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ben' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disable sign-in' }));
    expect(svc.roles).toEqual([]);
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Disable sign-in for Ben?' })).getByRole('button', { name: 'Yes, disable' }));
    await vi.waitFor(() => expect(svc.roles).toContainEqual(['disabled', 'u2', 'true']));
  });

  it('updates committee access from the selected account modal', async () => {
    svc.roles = [];
    renderAt('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Ben' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog', { name: 'Ben' });
    fireEvent.click(within(dialog).getByRole('button', { name: /MMS roles/ }));
    fireEvent.click(within(within(dialog).getByRole('group', { name: 'Groups for ben@x.com' })).getByLabelText('TCom'));
    await vi.waitFor(() => expect(svc.roles).toContainEqual(['groups', 'u2', 'tcom']));
  });

  it('lists and adds Leadership positions and terms for the selected account', async () => {
    svc.roles = [];
    renderAt('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Ben' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog', { name: 'Ben' });
    fireEvent.click(within(dialog).getByRole('button', { name: /MMS roles/ }));
    expect(await within(dialog).findByRole('button', { name: 'Treasurer' })).toBeInTheDocument();
    expect(within(dialog).getByText('2025–2027')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add position' }));
    const form = await screen.findByRole('dialog', { name: 'Add leadership position' });
    expect(within(form).getByRole('option', { name: 'Executive Committee (ExeCom)' })).toHaveValue('execom');
    expect(within(form).getByLabelText(/^Name shown on Leadership/)).toHaveValue('Ben');
    fireEvent.change(within(form).getByLabelText(/^Committee/), { target: { value: 'tcomm' } });
    fireEvent.click(within(form).getByRole('button', { name: /\(TCC\)/, pressed: false }));
    fireEvent.change(within(form).getByLabelText(/^Committee/), { target: { value: 'execom' } });
    expect(within(form).getByLabelText(/^Position/)).toHaveValue(''); // the other committee's position goes
    fireEvent.click(within(form).getByRole('button', { name: 'Vice President' }));
    expect(within(form).getByText('On Leadership, under current officers: Ben · Vice President')).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText(/^Term/), { target: { value: '2019' } });
    expect(within(form).getByText('On Leadership, under past officers: Ben · Vice President · 2019')).toBeInTheDocument();
    expect(within(form).queryByLabelText('Serving now')).toBeNull(); // the years already say so
    fireEvent.change(within(form).getByLabelText(/^Position/), { target: { value: 'VP' } });
    for (const gone of [/^Order/, /^Batch/, /^Photo/]) expect(within(form).queryByLabelText(gone)).toBeNull();
    fireEvent.click(within(form).getByRole('button', { name: 'Add position' }));
    await vi.waitFor(() => expect(svc.roles).toContainEqual(['officer', 'null', 'u2', 'Ben', 'VP', '2'])); // order from the role: VP after President
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add leadership position' })).toBeNull()); // closes once saved
    expect(within(dialog).getByText(/^Saved/)).toBeInTheDocument();
  });

  it('creates and deletes accounts (never your own)', async () => {
    svc.roles = [];
    renderAt('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Add an account' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText('New account email'), { target: { value: 'carlo@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));
    expect(screen.getByText('Enter their full name.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Carlo Reyes' } });
    fireEvent.change(screen.getByLabelText('New account email'), { target: { value: 'ben@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));
    expect(screen.getByText(/Looks like an existing account: Ben/)).toBeInTheDocument(); // same email as Ben
    expect(svc.roles).toEqual([]);
    fireEvent.change(screen.getByLabelText('New account email'), { target: { value: 'carlo@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));
    expect(await screen.findByText(/Forgot password/)).toBeInTheDocument();
    expect(svc.roles).toContainEqual(['create', 'carlo@x.com']);
    fireEvent.click(screen.getByRole('button', { name: 'Me' }));
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull(); // never your own
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ben' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Delete Ben?' }));
    expect(dialog.getByRole('button', { name: 'Delete account' })).toBeDisabled();
    expect(dialog.getByText(/Their tasks become unassigned/)).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText('Type ben@x.com to confirm'), { target: { value: 'BEN@x.com' } });
    svc.deleteFails = true;
    fireEvent.click(dialog.getByRole('button', { name: 'Delete account' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Try later'); // stays open and says why
    expect(svc.roles).not.toContainEqual(['delete', 'u2']);
    svc.deleteFails = false;
    fireEvent.click(dialog.getByRole('button', { name: 'Delete account' }));
    await vi.waitFor(() => expect(svc.roles).toContainEqual(['delete', 'u2']));
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete Ben?' })).toBeNull());
  });

  it('keeps the account when the delete dialog is dismissed', async () => {
    svc.roles = [];
    renderAt('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Ben' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep account' }));
    expect(screen.queryByRole('dialog', { name: 'Delete Ben?' })).toBeNull();
    expect(svc.roles).toEqual([]);
  });

  it('lists stage and batch, and opens a detail panel (joined, added by) to correct a profile', async () => {
    svc.roles = [];
    renderAt('/admin/users');
    const me = (await screen.findByText('me@x.com', {}, { timeout: 5000 })).closest('tr')!;
    expect(within(me).getByText('Full-fledged member')).toBeInTheDocument();
    expect(within(me).getByText('2015')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Batch' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Joined' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Details' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ben' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ben' });
    expect(dialog).toHaveTextContent('Added by');
    const sections = within(dialog).getByRole('navigation', { name: 'Form sections' });
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Benedict' } });
    fireEvent.click(within(sections).getByRole('button', { name: /Activity/ }));
    expect(await screen.findByRole('link', { name: 'Mt. Pulag' })).toHaveAttribute('href', '/admin/climbs/c1');
    fireEvent.click(within(sections).getByRole('button', { name: /Account/ }));
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Benedict');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save profile' }));
    await vi.waitFor(() => expect(svc.roles).toContainEqual(['profile', 'u2', 'Benedict', 'ben@x.com']));
  });

  it('opens an account from the link on its Members profile, and searches by batch', async () => {
    renderAt('/admin/users?open=u2');
    expect(await screen.findByRole('dialog', { name: 'Ben' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit log entries for this account' })).toHaveAttribute('href', '/admin/audit?target=u2');
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Ben' })).getByRole('button', { name: 'Close' }));
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'batch 2015' } });
    expect(screen.getByText('me@x.com')).toBeInTheDocument();
    expect(screen.queryByText('ben@x.com')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download CSV (1)' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'nogroup' } });
    expect(screen.queryByText('me@x.com')).not.toBeInTheDocument(); // in BOT
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'group:bot' } });
    expect(screen.getByText('me@x.com')).toBeInTheDocument();
    expect(screen.queryByText('ben@x.com')).not.toBeInTheDocument();
  });

  it('opens the whole list behind a number, dropping the search', async () => {
    renderAt('/admin/users?q=ben');
    expect(await screen.findByText('ben@x.com', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('cara@x.com')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Contributors/ }));
    expect(screen.getByLabelText('Search')).toHaveValue('');
    expect(screen.getByText('cara@x.com')).toBeInTheDocument();
  });

  it('shows everyone for an unknown filter, but keeps an emptied batch', async () => {
    const { unmount } = renderAt('/admin/users?show=nonsense');
    expect(await screen.findByText('ben@x.com', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('Show')).toHaveValue('');
    unmount();
    renderAt('/admin/users?show=batch:1999');
    expect(await screen.findByText(/No account matches/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText('Show')).toHaveValue('batch:1999');
  });

  it('says when sign-in details are loading or failed, not that nobody matches', async () => {
    let fail: (e: Error) => void = () => {};
    svc.signIns = () => new Promise((_, reject) => { fail = reject; });
    renderAt('/admin/users?show=disabled');
    expect(await screen.findByText('Loading sign-in details…', {}, { timeout: 5000 })).toBeInTheDocument();
    fail(new Error('offline'));
    expect(await screen.findByText(/Could not load sign-in details/)).toBeInTheDocument();
    svc.signIns = null;
  });
});
