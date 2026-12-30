import { screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  loadMerch: async () => [],
  loadClimbAddresses: async () => null,
  climbLoader: async () => ({
    id: 'c1', title: 'Mt. Pulag', status: 'open', location: 'Benguet', startDate: new Date(Date.now() + 864e6), maxParticipants: 12, registrationCount: 2,
    fees: [{ label: 'Climb fee', amount: '1850' }],
    announcements: [{ message: 'Bring a headlamp.', pinned: true }, { message: 'Van leaves 2 a.m.' }, { message: 'Menu posted.' }],
  }),
  climbsLoader: () => async () => null, announcementsLoader: () => async () => null, loadSettings: async () => null,
  loadSurveys: async () => null, loadGlossary: async () => null, loadOfficers: async () => null, loadCurrentOfficers: async () => null,
}));

describe('climb page, UX R2', () => {
  beforeEach(() => setSignedInHint(false));

  it('keeps pinned reminders in view and folds other updates under Updates (N)', async () => {
    renderAt('/climbs/c1');
    const reminders = await screen.findByRole('list', { name: 'Reminders' });
    expect(within(reminders).getByText('Bring a headlamp.')).toBeVisible();
    const updates = screen.getByText('Updates').closest('details');
    expect(updates).not.toHaveAttribute('open');
    expect(updates).toHaveTextContent('(2)');
    expect(within(updates as HTMLElement).getByText('Van leaves 2 a.m.')).toBeInTheDocument();
  });

  it('shows a phone action bar with fee and slots that points guests to how to join', async () => {
    renderAt('/climbs/c1');
    const bar = await screen.findByRole('region', { name: 'Join this climb' });
    expect(bar).toHaveTextContent('₱1,850 · 10 slots left');
    expect(within(bar).getByRole('link', { name: 'How to join' })).toBeInTheDocument();
  });
});
