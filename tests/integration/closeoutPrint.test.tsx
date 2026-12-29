import { screen, within } from '@testing-library/react';
import { toCloseoutReport } from '../../src/frontend/data/climbCloseout';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'e1', email: 'e@x.com', role: 'member', groups: ['execom'], emailVerified: true } }) }));
const state = vi.hoisted(() => ({ filed: true }));
vi.mock('../../src/frontend/services/useClimb', async () => {
  const { toClimbDetail } = await import('../../src/frontend/data/climbDetail');
  const climb = toClimbDetail({ id: 'c1', title: 'Mt. Apo', type: 'special', location: 'Davao', status: 'completed', dateLabel: 'Sep 17-20, 2026',
    officers: [{ role: 'Team Leader', name: 'Jo Lead' }], itinerary: [{ day: 'Day 1', entries: [{ time: '04:00', activity: 'Start trek' }] }] }, new Date('2026-12-21'));
  return { useClimb: () => climb };
});
vi.mock('../../src/frontend/services/adminRegistrations', async () => {
  const { toAdminReg } = await import('../../src/frontend/data/adminRegistrations');
  return {
    climbRegistrations: async () => [
      toAdminReg('r1', { name: 'Ana Cruz', status: 'confirmed', memberType: 'member', guests: [{ name: 'Ben' }], feeBreakdown: [{ label: 'Guide', amount: '1000', selected: true }], payments: [{ amount: 1000, status: 'verified' }] }),
      toAdminReg('r2', { name: 'Cy Lim', status: 'cancelled' }),
    ],
  };
});
vi.mock('../../src/frontend/services/expenses', () => ({ loadExpenses: async () => [{ label: 'Guide fee', amount: 800 }] }));
vi.mock('../../src/frontend/services/climbContacts', () => ({ loadContacts: async () => ({ climbId: 'c1', title: 'Mt. Apo', rows: [{ role: 'Guide', name: 'Haidy', mobile: '0956', notes: '' }] }) }));
vi.mock('../../src/frontend/services/climbCloseouts', () => ({
  loadCloseout: async () => (!state.filed ? null : toCloseoutReport('c1', {
    title: 'KXC',
    submittedAt: { toMillis: () => Date.UTC(2026, 9, 28) },
    postClimb: {
      narrative: 'Well organized.', actualDates: 'Oct 24-26, 2026', actualLocation: 'Tacadang, Benguet', attendance: ['r1'], filedByName: 'Cromwel',
      roster: [{ key: 'r1', name: 'Baby Arcega' }, { key: 'r2', name: 'Bryan Javier' }],
      contacts: [{ role: 'Guide', name: 'Haidy Titiwa', mobile: '0956', notes: '' }],
      details: { classification: 'Training Climb', category: 'External', trailClass: 'Class 4', elevation: '2600', preClimb: ['r1', 'r2'],
        officials: [{ role: 'Team Leader', name: 'Cromwel' }], people: [{ name: 'Ana', type: 'Guest', positive: 'Great', negative: '' }] },
    },
    financial: { verifiedCollections: 6000, actualExpenses: 6500, shortfall: 500, feeLines: [{ label: 'Van', expected: 6000, collected: 6000 }],
      expenseLines: [{ label: 'Van rental', amount: 6000 }, { label: 'Medal', amount: 500 }], participants: [{ name: 'Baby Arcega', amounts: [3000] }, { name: 'Bryan Javier', amounts: [3000] }] },
  })),
}));

describe('printable post climb report', () => {
  afterEach(() => { state.filed = true; });

  it('builds an automatic draft from the climb records when nothing is filed', async () => {
    state.filed = false;
    renderAt('/admin/closeouts/c1/print');
    expect(await screen.findByRole('heading', { name: 'Post Climb Report: Mt. Apo' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/Automatic draft from the site’s records/);
    expect(within(screen.getByRole('table', { name: 'Climb officials' })).getByText('Jo Lead')).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Pertinent contacts' })).getByText('Haidy')).toBeInTheDocument();
    const sheet = within(screen.getByRole('table', { name: 'Attendance sheet' })).getAllByRole('row').map((r) => r.textContent);
    expect(sheet.slice(1)).toEqual(['1Ana CruzP', '2BenP']); // confirmed party and guests ticked present by default
    expect(within(screen.getByRole('table', { name: 'Actual itinerary' })).getByText('Start trek')).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Financial statement' })).getAllByRole('row').at(-1)).toHaveTextContent('Total₱1,000');
    expect(within(screen.getByRole('table', { name: 'Actual expenses' })).getAllByRole('row').at(-1)).toHaveTextContent('Total₱800');
    expect(screen.queryByText(/the filer attests/)).not.toBeInTheDocument();
  });

  it('lays out the report like the MMS template', async () => {
    renderAt('/admin/closeouts/c1/print');
    expect(await screen.findByRole('heading', { name: 'Post Climb Report: KXC' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Training Climb · External')).toBeInTheDocument();
    expect(screen.getByText(/Cromwel · /)).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Pertinent contacts' })).getByText('Haidy Titiwa')).toBeInTheDocument();
    const sheet = within(screen.getByRole('table', { name: 'Attendance sheet' })).getAllByRole('row');
    expect(sheet[2]).toHaveTextContent('2Bryan JavierP');
    const statement = within(screen.getByRole('table', { name: 'Financial statement' })).getAllByRole('row');
    expect(statement.at(-1)).toHaveTextContent('Total₱6,000');
    expect(within(screen.getByRole('table', { name: 'Actual expenses' })).getAllByRole('row').at(-1)).toHaveTextContent('Total₱6,500');
    expect(screen.getByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument();
  });
});
