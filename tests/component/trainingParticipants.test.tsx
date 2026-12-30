import { fireEvent, render, screen, within } from '@testing-library/react';
import TrainingParticipants from '../../src/frontend/components/TrainingParticipants';

const svc = vi.hoisted(() => ({ groups: [] as string[], ticks: [] as [string, boolean][], staff: [] as unknown[][], attended: ['u5'], removed: [] as string[], dues: null as unknown[] | null, gate: undefined as Promise<void> | undefined }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u0', role: 'member', groups: svc.groups, membership: { accountType: 'member' } } }) }));
vi.mock('../../src/frontend/services/eventParticipants', () => ({
  loadParticipants: async () => [{ id: 'p1', uid: 'u1', name: 'Ana', attended: true }, { id: 'p2', uid: '', name: 'Ben', attended: false }],
  addParticipant: async () => undefined, removeParticipant: async (p: { id: string }) => {
    await svc.gate;
    svc.removed.push(p.id);
  }, accountNames: async () => [],
  loadStaffAttended: async () => svc.attended, setStaffAttended: async (...args: unknown[]) => { svc.staff.push(args); },
}));
vi.mock('../../src/frontend/services/traineeTracker', () => ({ setAttended: async (id: string, on: boolean) => { svc.ticks.push([id, on]); }, recordDues: () => (svc.dues ? Promise.resolve(svc.dues) : Promise.reject(new Error('denied'))) }));

describe('training session roster', () => {
  beforeEach(() => Object.assign(svc, { groups: [], ticks: [], staff: [], attended: ['u5'] }));

  it('shows members who attended', async () => {
    render(<TrainingParticipants eventId="2026-01-03-m--orientation" />);
    expect(await screen.findByText('✓ 1 attended')).toBeInTheDocument();
    expect(screen.getByText('✓ Yes')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    const table = within(screen.getByRole('table', { name: 'Trainees' }));
    expect(table.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Account', 'Attended']);
    expect(table.getByRole('row', { name: /Ben/ })).toHaveTextContent('Added by organizers');
  });

  it('warns TCom who has not paid, without blocking the Attended tick', async () => {
    svc.groups = ['tcom'];
    const due = { recordId: 'b27', record: 'BMCM 2027', tba: false, waitlisted: false };
    svc.dues = [{ ...due, uid: 'u1', amount: 4880 }, { ...due, uid: 'u5', amount: 0 }];
    const staff = [{ uid: 'u5', name: 'Cora', role: 'Speaker' }, { uid: 'u9', name: 'Eve', role: 'Training officer' }];
    render(<TrainingParticipants eventId="2027-01-16-m--bmc" staff={staff} recordId="b27" />);
    expect(await screen.findByText('⚠ ₱4,880 unpaid')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Cora/ })).toHaveTextContent('✓ Settled');
    expect(screen.getByRole('row', { name: /Eve/ })).toHaveTextContent('Not registered');
    expect(screen.getByRole('checkbox', { name: 'Attended: Ana' })).toBeEnabled();
  });

  it('says when payments fail to load, and hides them from members', async () => {
    svc.groups = ['tcom'];
    svc.dues = null;
    const { unmount } = render(<TrainingParticipants eventId="e1" recordId="b27" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load payments');
    unmount();
    svc.groups = [];
    svc.dues = [];
    render(<TrainingParticipants eventId="e1" recordId="b27" />);
    expect(await screen.findByText('✓ 1 attended')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Payment' })).not.toBeInTheDocument();
  });

  it('counts officers and speakers as participants, once each', async () => {
    const staff = [{ uid: 'u1', name: 'Ana', role: 'Speaker' }, { uid: 'u5', name: 'Cora', role: 'Team Leader, Speaker' }, { uid: '', name: 'Dan', role: 'Speaker' }, { uid: 'u9', name: 'ben', role: 'Speaker' }];
    render(<TrainingParticipants eventId="2026-01-03-m--orientation" staff={staff} />);
    expect(await screen.findByRole('heading', { name: 'Participants (4).' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Officers and speakers (3)' })).toBeInTheDocument(); // linked ben: his typed trainee entry can't be credited
    expect(screen.getByRole('heading', { name: 'Trainees (2)' })).toBeInTheDocument();
    expect(screen.getAllByText('Ana')).toHaveLength(1);
    expect(screen.getByRole('cell', { name: 'Team Leader, Speaker' })).toBeInTheDocument();
  });

  it('lets TCom tick officers and speakers with an account', async () => {
    svc.groups = ['tcom'];
    render(<TrainingParticipants eventId="e1" staff={[{ uid: 'u5', name: 'Cora', role: 'Speaker' }, { uid: 'u6', name: 'Eli', role: 'Officer' }, { uid: '', name: 'Dan', role: 'Speaker' }]} />);
    await screen.findByRole('heading', { name: 'Officers and speakers (3)' });
    const row = (name: string) => within(screen.getAllByRole('row').find((li) => li.textContent?.includes(name))!);
    expect(await row('Cora').findByRole('checkbox', { checked: true })).toBeInTheDocument();
    fireEvent.click(row('Eli').getByRole('checkbox', { checked: false }));
    fireEvent.click(row('Cora').getByRole('checkbox'));
    expect(svc.staff).toEqual([['e1', 'u6', 'u0', true], ['e1', 'u5', 'u0', false]]);
    expect(row('Dan').queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('keeps the staff tick reachable for someone also on the trainee list, counted once', async () => {
    svc.groups = ['tcom'];
    svc.attended = ['u1'];
    render(<TrainingParticipants eventId="e1" staff={[{ uid: 'u1', name: 'Ana', role: 'Officer' }, { uid: 'u8', name: 'Ben', role: 'Speaker' }]} />);
    expect(await screen.findByRole('heading', { name: 'Officers and speakers (2)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Participants (2).' })).toBeInTheDocument();
    const staffRow = screen.getByRole('cell', { name: 'Officer' }).closest('tr')!;
    fireEvent.click(within(staffRow).getByRole('checkbox', { checked: true }));
    expect(svc.staff).toEqual([['e1', 'u1', 'u0', false]]);
  });

  it('asks in a dialog before removing someone', async () => {
    Object.assign(svc, { groups: ['tcom'], removed: [] });
    render(<TrainingParticipants eventId="e1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Ana' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Remove Ana?' }));
    expect(dialog.getByText(/their attendance here is lost/)).toBeInTheDocument();
    expect(svc.removed).toEqual([]);
    svc.gate = new Promise<void>((_, reject) => { setTimeout(() => reject(new Error('Offline')), 50); });
    fireEvent.click(dialog.getByRole('button', { name: 'Remove' }));
    expect(dialog.getByRole('button', { name: 'Close' })).toBeDisabled(); // a failure can't be missed
    expect(await dialog.findByRole('alert')).toHaveTextContent('Not done: Offline');
    svc.gate = undefined;
    await vi.waitFor(() => expect(dialog.getByRole('button', { name: 'Remove' })).toBeEnabled());
    fireEvent.click(dialog.getByRole('button', { name: 'Remove' }));
    await vi.waitFor(() => expect(svc.removed).toEqual(['p1']));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('lets TCom tick attendance', async () => {
    svc.groups = ['tcom'];
    render(<TrainingParticipants eventId="2026-01-03-m--orientation" />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Attended/, checked: false }));
    expect(svc.ticks).toEqual([['p2', true]]);
  });
});
