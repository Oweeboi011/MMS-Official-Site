import { fireEvent, render, screen } from '@testing-library/react';
import TrainingParticipants from '../../src/frontend/components/TrainingParticipants';

const svc = vi.hoisted(() => ({ groups: [] as string[], ticks: [] as [string, boolean][] }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u0', role: 'member', groups: svc.groups, membership: { accountType: 'member' } } }) }));
vi.mock('../../src/frontend/services/eventParticipants', () => ({
  loadParticipants: async () => [{ id: 'p1', uid: 'u1', name: 'Ana', attended: true }, { id: 'p2', uid: '', name: 'Ben', attended: false }],
  addParticipant: async () => undefined, removeParticipant: async () => undefined, accountNames: async () => [],
}));
vi.mock('../../src/frontend/services/traineeTracker', () => ({ setAttended: async (id: string, on: boolean) => { svc.ticks.push([id, on]); } }));

describe('training session roster', () => {
  beforeEach(() => Object.assign(svc, { groups: [], ticks: [] }));

  it('shows members who attended', async () => {
    render(<TrainingParticipants eventId="2026-01-03-m--orientation" />);
    expect(await screen.findByText('✓ 1 attended')).toBeInTheDocument();
    expect(screen.getByText('✓ Attended')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('counts officers and speakers as participants, once each', async () => {
    const staff = [{ uid: 'u1', name: 'Ana', role: 'Speaker' }, { uid: 'u5', name: 'Cora', role: 'Team Leader, Speaker' }, { uid: '', name: 'Dan', role: 'Speaker' }, { uid: 'u9', name: 'ben', role: 'Speaker' }];
    render(<TrainingParticipants eventId="2026-01-03-m--orientation" staff={staff} />);
    expect(await screen.findByRole('heading', { name: 'Participants (4).' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Officers and speakers (2)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Trainees (2)' })).toBeInTheDocument();
    expect(screen.getAllByText('Ana')).toHaveLength(1);
    expect(screen.getByText('· Team Leader, Speaker')).toBeInTheDocument();
  });

  it('lets TCom tick attendance', async () => {
    svc.groups = ['tcom'];
    render(<TrainingParticipants eventId="2026-01-03-m--orientation" />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Attended/, checked: false }));
    expect(svc.ticks).toEqual([['p2', true]]);
  });
});
