import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/releaseNotes', () => ({
  publishedNotes: async () => [
    { id: 'n1', title: 'Register on the new site', body: 'Big news.\n\n- Pay by **GCash**\n- My Climbs', publishedAt: 50 },
    { id: 'n2', title: 'Gear list', body: 'Who has gear.', publishedAt: 40 },
    { id: 'n3', title: 'Tasks', body: 'Priority.', publishedAt: 30 },
    { id: 'n4', title: 'Merch', body: 'Order shirts.', publishedAt: 20 },
  ],
}));

describe('what’s new', () => {
  it('lists published release notes with lists and bold', async () => {
    renderAt('/account/whats-new');
    expect(await screen.findByRole('heading', { name: 'Register on the new site' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('GCash').tagName).toBe('STRONG');
    expect(screen.getByText('My Climbs', { selector: 'li' })).toBeInTheDocument();
  });

  it('tags notes since the last visit, folds older ones and searches', async () => {
    localStorage.setItem('mms.seenReleaseNote', '35');
    renderAt('/account/whats-new');
    expect(await screen.findByRole('heading', { name: /Register on the new site/ }, { timeout: 5000 })).toHaveTextContent('New');
    expect(screen.getByRole('heading', { name: 'Tasks' })).not.toHaveTextContent('New');
    expect(screen.getByText('Older updates (1)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search updates'), { target: { value: 'shirts' } });
    expect(screen.getByRole('heading', { name: 'Merch' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Tasks' })).not.toBeInTheDocument();
  });
});
