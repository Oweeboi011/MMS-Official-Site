import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TraineeTrackerPage from '../../src/frontend/pages/TraineeTrackerPage';

const svc = vi.hoisted(() => ({ groups: [] as string[], loadDues: vi.fn() }));
const session = { title: 'Wall', start: '2026-02-01', kind: 'Training', course: 'bmcm', trainingRecordId: 'bmcm' };
const events = [session];
const blocks = [{ type: 'calendar', events }];
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'o1', email: 'o@x.com', role: 'member', groups: svc.groups } }) }));
vi.mock('../../src/frontend/services/useSiteData', () => ({ useLiveBlocks: () => blocks }));
vi.mock('../../src/frontend/services/useCalendarEvents', () => ({ useCalendarEvents: () => events }));
vi.mock('../../src/frontend/components/admin/InductionList', () => ({ default: () => null }));
vi.mock('../../src/frontend/components/Avatar', () => ({ default: () => null }));
vi.mock('../../src/frontend/services/traineeTracker', () => ({
  loadAttendance: async () => [{ id: 'a', eventId: '2026-02-01-m--wall', uid: 'u1', name: 'Ana', attended: true }],
  loadRecords: async () => [], loadDues: svc.loadDues, saveRecord: vi.fn(), setAttended: vi.fn(),
}));

const show = () => render(<MemoryRouter><TraineeTrackerPage /></MemoryRouter>);

describe('trainee tracker balances', () => {
  beforeEach(() => svc.loadDues.mockReset().mockResolvedValue({ dues: [{ uid: 'u1', recordId: 'bmcm', record: 'BMCM', amount: 500 }], loaded: 1, failed: ['Major hike'] }));

  it('shows TCom the balance and names a record that could not be read', async () => {
    svc.groups = ['tcom'];
    show();
    expect(await screen.findByText('⚠ ₱500 balance')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Balances leave out Major hike');
    expect(svc.loadDues).toHaveBeenCalledWith('2026', ['bmcm']);
  });

  it('says balances are loading and holds the CSV until they settle', async () => {
    svc.groups = ['tcom'];
    let settle = () => undefined as void;
    svc.loadDues.mockReturnValue(new Promise((r) => { settle = () => r({ dues: [], loaded: 1, failed: [] }); }));
    show();
    expect(await screen.findByRole('button', { name: 'Download CSV' })).toBeDisabled();
    expect(screen.getByText('Loading balances…')).toBeInTheDocument();
    settle();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Download CSV' })).toBeEnabled());
  });

  it('neither loads balances nor warns for officers who may not read payments', async () => {
    svc.groups = ['execom'];
    show();
    await waitFor(() => expect(screen.getAllByText(/Ana/).length).toBeGreaterThan(0));
    expect(svc.loadDues).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /With balance/ })).not.toBeInTheDocument();
  });
});
