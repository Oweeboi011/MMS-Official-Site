import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'a1', email: 'a@example.test', role: 'admin', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/siteFacts', () => ({ loadSiteFacts: async () => ({ counts: {}, settings: {}, openClimbs: 0, registrationOpen: true, writesEnabled: true, unreadable: ['surveys'] }) }));

describe('admin: site map', () => {
  it('opens on the to-do list, and each number shows its pages', async () => {
    renderAt('/admin/sitemap');
    const todo = await screen.findByRole('link', { name: /To do$/ }, { timeout: 5000 });
    expect(todo).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByText('Nothing to do.')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t read: surveys');
    fireEvent.click(screen.getByRole('link', { name: /^\d+ ?Live$/ }));
    expect(screen.getAllByText('Nothing to do.').length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search these pages' }), { target: { value: 'zzz' } });
    expect(screen.getByText('0 pages')).toBeInTheDocument();
  });
});
