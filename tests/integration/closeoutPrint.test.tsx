import { screen, within } from '@testing-library/react';
import { toCloseoutReport } from '../../src/frontend/data/climbCloseout';
import { renderAt } from '../helpers';

vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'e1', email: 'e@x.com', role: 'member', groups: ['execom'], emailVerified: true } }) }));
vi.mock('../../src/frontend/services/climbCloseouts', () => ({
  loadCloseout: async () => toCloseoutReport('c1', {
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
  }),
}));

describe('printable post climb report', () => {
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
