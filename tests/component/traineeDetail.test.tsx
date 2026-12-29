import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TraineeDetail from '../../src/frontend/components/admin/TraineeDetail';
import { trainees, yearSessions } from '../../src/frontend/data/traineeTracker';

vi.mock('../../src/frontend/services/users', () => ({
  loadUser: async (uid: string) => ({ uid, email: 'ana@x.com', name: 'Ana', role: 'member', createdAt: 0, addedBy: '', canEmailMembers: false, groups: [] }),
  userClimbs: async () => [],
}));
vi.mock('../../src/frontend/components/Avatar', () => ({ default: () => null }));
vi.mock('../../src/frontend/components/MemberRecord', () => ({ default: () => null }));

const sessions = yearSessions([{ title: 'Orientation', start: '2026-01-03', kind: 'Training', course: 'bmcm', required: true }, { title: 'Wall', start: '2026-02-01', kind: 'Training', course: 'bmcm' }], '2026');
const [row] = trainees(sessions, [{ id: 'a', eventId: '2026-02-01-m--wall', uid: 'u1', name: 'Ana', attended: true }, { id: 'b', eventId: '2026-01-03-m--orientation', uid: 'u1', name: 'Ana', attended: false }], [], '2026-12-01');
const show = (admin: boolean) => render(<MemoryRouter><TraineeDetail row={row} sessions={sessions} status="Behind" admin={admin} onClose={() => undefined} /></MemoryRouter>);

describe('trainee detail', () => {
  it('shows progress and, for admins, the account', async () => {
    show(true);
    expect(screen.getByText('Sessions (1 of 2 attended)')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Orientation/ })).toHaveTextContent('⚠ Missed (required)');
    expect(screen.getByRole('note', { name: 'What’s missing' })).toHaveTextContent('⚠ Missed, required (1): Orientation');
    expect(await screen.findByText('ana@x.com')).toBeInTheDocument();
    expect(screen.getByText('Contact, emergency and health details')).toBeInTheDocument();
  });

  it('lists the unpaid balance per Training record, linked to its money tab', () => {
    render(<MemoryRouter><TraineeDetail row={{ ...row, balance: 1500, dues: [{ uid: 'u1', recordId: 'bmcm26', record: 'BMCM 2026', amount: 1500 }] }} sessions={sessions} status="Behind" admin={false} onClose={() => undefined} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'BMCM 2026 · ₱1,500' })).toHaveAttribute('href', '/admin/climbs/bmcm26?tab=money');
  });

  it('keeps the account from officers who are not admins', () => {
    show(false);
    expect(screen.getByText('Account and contact details: admins only.')).toBeInTheDocument();
    expect(screen.queryByText('ana@x.com')).not.toBeInTheDocument();
  });
});
