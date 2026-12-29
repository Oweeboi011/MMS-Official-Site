import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ groups: ['execom'] as string[], role: 'member', refreshed: 0 }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'e@x.com', role: who.role, emailVerified: true, groups: who.groups } }) }));
vi.mock('../../src/frontend/services/finance', () => ({
  loadFinance: async () => ({ updatedAt: Date.parse('2026-12-07T19:15:00Z'), climbs: [
    { climbId: 'c1', title: 'Mt. Pulag', date: '2026-12-05', cancelled: false, teamLeader: 'Cara Reyes', sessions: [], people: 2, expected: 2000, verified: 1500, inReview: 400, refunds: 0, expenses: 300, outstanding: 500, net: 1200, donations: 250 },
    { climbId: 'c2', title: 'Mt. Batulao', date: '2026-11-08', cancelled: false, sessions: [], people: 1, expected: 900, verified: 900, inReview: 0, refunds: 0, expenses: 0, outstanding: 0, net: 900, donations: 0 },
    { climbId: 'b1', title: 'BMCM 2027', date: '2026-10-12', cancelled: false, teamLeader: '', training: true, sessions: [{ session: 'Session 3: Rope work', fees: 600, expenses: 800 }], people: 3, expected: 9000, verified: 6000, inReview: 0, refunds: 0, expenses: 2300, outstanding: 3000, net: 3700, donations: 0 },
  ], merch: [{ merchId: 'm1', title: 'Climb shirt', date: '2026-12-20', orders: 2, pieces: 3, expected: 1350, verified: 900, inReview: 450, outstanding: 450, costs: 300, net: 600, paidByMonth: { '2026-12': 900 } }],
  events: [{ entryId: 'e1', title: 'Tree planting', date: '2026-12-09', deleted: false, expenses: 100, budget: 80 }, { entryId: 'gone', title: 'Deleted event', date: '2026-10-01', deleted: true, expenses: 20, budget: 0 }] }),
  refreshFinance: async () => { who.refreshed += 1; },
}));

describe('financial report', () => {
  it('shows ExeCom the money per climb and what needs a look', async () => {
    renderAt('/finance');
    const row = await screen.findByRole('row', { name: /Mt\. Pulag/ }, { timeout: 5000 });
    expect(within(row).getByText('₱1,200')).toBeInTheDocument();
    expect(within(row).getByText(/Payments to review/)).toBeInTheDocument();
    expect(within(row).getByText('₱250')).toBeInTheDocument();
    expect(within(row).getByText('Cara Reyes')).toBeInTheDocument();
    expect(within(row).queryByRole('link', { name: 'Mt. Pulag' })).toBeNull(); // the climb's admin page is admins only
    expect(screen.queryByRole('button', { name: 'Refresh now' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Climb shirt/ })).getByText('₱1,350')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Money per month' })).getByRole('row', { name: /December/ })).toHaveTextContent('₱2,400₱0₱700₱1,700'); // expenses: climb 300, merch 300, event 100
    const events = within(screen.getByRole('region', { name: 'Expenses per event' }));
    expect(events.getByRole('row', { name: /Tree planting/ })).toHaveTextContent('₱100₱80Over budget');
    expect(events.getByRole('link', { name: 'Tree planting' })).toHaveAttribute('href', '/events/e1');
    expect(events.queryByRole('link', { name: 'Deleted event' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Money per training' })).getByRole('row', { name: /BMCM 2027/ })).toHaveTextContent('₱3,700');
    expect(within(screen.getByRole('region', { name: 'Money per training session' })).getByRole('row', { name: /Rope work/ })).toHaveTextContent('₱800');
    expect(within(screen.getByRole('region', { name: 'Money per climb' })).queryByText('BMCM 2027')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download CSV' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Money per climb' })).queryByRole('columnheader', { name: 'Refunds' })).not.toBeInTheDocument(); // zero for every climb
  });

  it('lets an admin refresh it now', async () => {
    who.role = 'admin';
    renderAt('/finance');
    expect(await screen.findByRole('link', { name: 'Mt. Pulag' }, { timeout: 5000 })).toHaveAttribute('href', '/admin/climbs/c1');
    fireEvent.click(await screen.findByRole('button', { name: 'Refresh now' }));
    await screen.findByRole('button', { name: 'Refresh now' });
    expect(who.refreshed).toBe(1);
    who.role = 'member';
  });

  it('keeps guest accounts out', async () => {
    who.groups = [];
    renderAt('/finance');
    expect(await screen.findByText(/doesn’t have access to the financial report/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('Mt. Pulag')).not.toBeInTheDocument();
    who.groups = ['execom'];
  });
});
