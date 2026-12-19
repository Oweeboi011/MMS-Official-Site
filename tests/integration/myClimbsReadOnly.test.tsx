import { screen } from '@testing-library/react';
import { renderAt } from '../helpers';
import { toMyClimb } from '../../src/frontend/data/myClimbs';

vi.mock('../../src/frontend/services/firebaseEnv', async (original) => ({ ...(await original<object>()), registrationEnabled: true, writesEnabled: false }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'ana@x.com', role: 'member', emailVerified: true } }) }));
vi.mock('../../src/frontend/services/registrations', () => ({
  myRegistrations: async () => [toMyClimb('r1', { climbId: 'soon', climbTitle: 'Mt. Pulag', status: 'confirmed', paymentStatus: 'unpaid', amountPaid: 200, feeBreakdown: [{ label: 'Guide', amount: '1500', selected: true }] })],
}));
vi.mock('../../src/frontend/services/notifications', () => ({ myNotifications: async () => [], markRead: async () => undefined }));
vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  climbLoader: async (id: string) => ({ id, title: id, status: 'open', startDate: new Date(Date.now() + 864e6), gcashName: 'MMS Treasury' }),
  climbsLoader: () => async () => null, announcementsLoader: () => async () => null, loadSettings: async () => null,
  loadSurveys: async () => null, loadOfficers: async () => null, loadCurrentOfficers: async () => null,
  entriesLoader: () => async () => null, loadClimbLog: async () => null,
}));

describe('My Climbs preview', () => {
  it('keeps preview read-only even when new registrations are enabled and links back to official My climbs', async () => {
    renderAt('/account/climbs');
    expect(await screen.findByRole('link', { name: 'Mt. Pulag' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/This build is read-only/)).toBeInTheDocument();
    expect(screen.getByText(/Balance ₱1,300/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancel registration|Send payment|Submit payment/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'official MMS site' })).toHaveAttribute('href', 'https://www.metropolitanms.org/account/climbs');
    expect(screen.queryByText('Pay your balance below.')).not.toBeInTheDocument();
  });
});
