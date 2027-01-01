import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';
import { toMyClimb } from '../../src/frontend/data/myClimbs';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'me@x.com', role: 'admin', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/users', () => ({
  loadSignInInfo: async () => [{ uid: 'u1', lastSignIn: 0, methods: [], verified: true, disabled: true }],
  listUsers: async () => [
    { uid: 'u1', email: 'ana@x.com', name: 'Ana', role: 'admin', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: ['tcom'], membership: { accountType: 'member', stage: 'trainee', memberSince: 2024 } },
    { uid: 'u2', email: 'ben@x.com', name: 'Ben', role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [] },
  ],
  memberActivity: async () => ({
    regs: [{ userId: 'u1', climb: toMyClimb('r1', { climbId: 'c1', climbTitle: 'Mt. Pulag', status: 'confirmed' }) }],
    climbs: [{ id: 'c2', title: 'Mt. Apo', dateLabel: 'Jan 9', officers: [{ uid: 'u1', role: 'Team Leader' }] }],
    capped: false,
  }),
}));

vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {}, app: {} }) }));
vi.mock('firebase/functions', () => ({ getFunctions: () => ({}), httpsCallable: () => async () => ({ data: { levels: { u1: 'experienced' } } }) }));
vi.mock('firebase/firestore/lite', () => ({
  collection: () => ({}), limit: () => ({}), where: () => ({}), query: () => ({}), orderBy: () => ({}), documentId: () => ({}), startAfter: () => ({}),
  getDocs: async () => ({ size: 0, docs: [] }),
}));
vi.mock('../../src/frontend/services/publicData', async (real) => ({ ...(await real<object>()), loadOfficers: async () => [{ uid: 'u1', name: 'Ana', role: 'Training Director', body: 'tcomm', current: true }] }));

describe('admin: members', () => {
  it('lists each account with committee, stage, batch and counts, with leaderboards', async () => {
    renderAt('/admin/members');
    const table = await screen.findByRole('table', { name: /^Members with/ }, { timeout: 5000 });
    const ana = within(table).getByRole('link', { name: 'Ana' }).closest('tr')!;
    expect(ana).toHaveTextContent('TCom');
    expect(ana).toHaveTextContent('TCom Training Director (current)');
    expect(ana).toHaveTextContent('Trainee');
    expect(ana).toHaveTextContent('2024');
    expect(ana).toHaveTextContent('Experienced');
    expect(ana).toHaveTextContent('Admin');
    expect(within(ana).getByRole('link', { name: 'Ana' })).toHaveAttribute('href', '/admin/members/u1');
    expect(within(screen.getByRole('region', { name: 'Most climbs led' })).getByRole('link', { name: 'Ana' })).toBeInTheDocument();
    expect(within(ana).queryByText('ana@x.com')).not.toBeInTheDocument(); // emails hidden for screen sharing
    fireEvent.click(screen.getByRole('button', { name: 'Show emails' }));
    expect(within(ana).getByText('ana@x.com')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /MMS members/ })); // a number opens its list
    expect(screen.getByLabelText('Show')).toHaveValue('members');
    expect(within(table).queryByText('Ben')).not.toBeInTheDocument();
  });

  it('flags an account whose sign-in is disabled', async () => {
    renderAt('/admin/members');
    expect(await screen.findByText('⚠ Sign-in disabled', {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('shows a member profile with their climbs', async () => {
    renderAt('/admin/members/u1');
    expect(await screen.findByRole('heading', { name: 'Ana' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mt. Pulag' })).toHaveAttribute('href', '/admin/climbs/c1');
    expect(within(screen.getByRole('region', { name: 'Climbs led' })).getAllByText(/Team Leader/).length).toBeGreaterThan(0);
    expect(within(screen.getByRole('region', { name: 'Talks' })).getByText('None yet.')).toBeInTheDocument();
  });
});
