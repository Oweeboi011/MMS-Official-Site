import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const calls = vi.hoisted(() => ({ groups: [] as unknown[][] }));
const who = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../../src/frontend/services/useAccount', () => ({
  useAccount: () => ({ status: 'signedIn', account: { uid: 'a0', email: 'admin@x.com', name: 'Admin', role: who.role, emailVerified: true, groups: [] } }),
}));
vi.mock('../../src/frontend/services/users', () => ({
  listUsers: async () => [
    { uid: 'u1', email: 'ana@x.com', name: 'Ana Cruz', role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: ['execom'] },
    { uid: 'u2', email: 'ben@x.com', name: 'Ben Reyes', role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: ['tcom', 'bot'] },
    { uid: 'u3', email: 'cara@x.com', name: '', role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [] },
  ],
  setGroups: async (uid: string, groups: string[], label: string, name: string) => { calls.groups.push([uid, groups, label, name]); },
}));

const committee = (name: string) => screen.getByRole('region', { name });

describe('admin committee members', () => {
  beforeEach(() => { calls.groups.length = 0; who.role = 'admin'; });

  it('lists the members of BOT, ExeCom and TCom', async () => {
    renderAt('/admin/committees');
    await screen.findByRole('heading', { name: /ExeCom/ });
    expect(within(committee('ExeCom')).getByText('Ana Cruz')).toBeInTheDocument();
    expect(within(committee('TCom')).getByText('Ben Reyes')).toBeInTheDocument();
    expect(within(committee('BOT')).getByText('Ben Reyes')).toBeInTheDocument();
    expect(within(committee('ExeCom')).queryByText('Ben Reyes')).not.toBeInTheDocument();
  });

  it('adds an existing account to a committee, keeping the groups they already have', async () => {
    renderAt('/admin/committees');
    await screen.findByRole('heading', { name: /ExeCom/ });
    const box = committee('ExeCom');
    fireEvent.change(within(box).getByLabelText('Add a person to ExeCom'), { target: { value: 'u2' } });
    fireEvent.click(within(box).getByRole('button', { name: 'Add to ExeCom' }));
    await act(async () => { await Promise.resolve(); });
    expect(calls.groups).toEqual([['u2', ['tcom', 'bot', 'execom'], 'ben@x.com', 'Ben Reyes']]);
  });

  it('removes someone from one committee and leaves their others alone', async () => {
    renderAt('/admin/committees');
    await screen.findByRole('heading', { name: /ExeCom/ });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ben Reyes from TCom' }));
    expect(calls.groups).toEqual([]);
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Remove Ben Reyes from TCom?' })).getByRole('button', { name: 'Remove from committee' }));
    await act(async () => { await Promise.resolve(); });
    expect(calls.groups).toEqual([['u2', ['bot'], 'ben@x.com', 'Ben Reyes']]);
  });

  it('offers only people who are not in the committee yet, by email when they have no name', async () => {
    renderAt('/admin/committees');
    await screen.findByRole('heading', { name: /ExeCom/ });
    const select = within(committee('ExeCom')).getByLabelText('Add a person to ExeCom');
    expect(within(select).queryByRole('option', { name: /Ana Cruz/ })).not.toBeInTheDocument();
    expect(within(select).getByRole('option', { name: 'cara@x.com' })).toBeInTheDocument();
  });

  it('is for admins only', async () => {
    who.role = 'member';
    renderAt('/admin/committees');
    expect(await screen.findByText(/Admins only/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'ExeCom' })).not.toBeInTheDocument();
  });
});
