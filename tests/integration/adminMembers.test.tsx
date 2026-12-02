import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';
import { toMyClimb } from '../../src/frontend/data/myClimbs';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'me@x.com', role: 'admin', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/users', () => ({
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

describe('admin: members', () => {
  it('lists each account with role, stage, batch, climbs joined and climbs led', async () => {
    renderAt('/admin/members');
    const ana = (await screen.findByText('Ana', {}, { timeout: 5000 })).closest('tr')!;
    expect(ana).toHaveTextContent('Admin · TCom');
    expect(ana).toHaveTextContent('Trainee');
    expect(ana).toHaveTextContent('2024');
    expect(within(ana).getByRole('link', { name: 'Mt. Pulag' })).toHaveAttribute('href', '/admin/climbs/c1');
    expect(within(ana).getByRole('link', { name: 'Mt. Apo' }).closest('li')).toHaveTextContent('Team Leader');
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'members' } });
    expect(screen.queryByText('Ben')).not.toBeInTheDocument();
  });
});
