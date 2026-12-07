import { screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ groups: ['execom'] as string[] }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'e@x.com', role: 'member', emailVerified: true, groups: who.groups } }) }));
vi.mock('../../src/frontend/services/finance', () => ({
  loadFinance: async () => ({ updatedAt: Date.parse('2026-12-07T19:15:00Z'), climbs: [
    { climbId: 'c1', title: 'Mt. Pulag', date: '2026-12-05', cancelled: false, people: 2, expected: 2000, verified: 1500, inReview: 400, refunds: 0, expenses: 300, outstanding: 500, net: 1200 },
  ] }),
}));

describe('financial report', () => {
  it('shows ExeCom the money per climb and what needs a look', async () => {
    renderAt('/account/finance');
    const row = await screen.findByRole('row', { name: /Mt\. Pulag/ }, { timeout: 5000 });
    expect(within(row).getByText('₱1,200')).toBeInTheDocument();
    expect(within(row).getByText(/Payments to review/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finance' })).toHaveAttribute('href', '/account/finance');
  });

  it('keeps guest accounts out', async () => {
    who.groups = [];
    renderAt('/account/finance');
    expect(await screen.findByText(/doesn’t have access to the financial report/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('Mt. Pulag')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Finance' })).not.toBeInTheDocument();
    who.groups = ['execom'];
  });
});
