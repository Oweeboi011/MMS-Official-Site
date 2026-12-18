import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TraineeArea from '../../src/frontend/components/TraineeArea';
import { toEventPrivate } from '../../src/frontend/data/climbPrivate';

const svc = vi.hoisted(() => ({ signedIn: true, onRoster: true, groups: [] as string[], rawFails: false, saved: [] as unknown[][] }));
vi.mock('../../src/frontend/services/useAccount', () => ({
  useAccount: () => (svc.signedIn
    ? { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', groups: svc.groups, emailVerified: true } }
    : { status: 'signedOut' }),
}));
vi.mock('../../src/frontend/services/eventPrivate', () => ({
  loadEventPrivate: async () => (svc.onRoster ? toEventPrivate({
    meetings: [{ date: '2027-02-10', time: '7 PM', link: 'https://meet.example/x', notes: 'Bring\nyour notes' }],
    resources: [{ label: 'Module 1', url: 'https://x/module.pdf' }, { label: 'Bad', url: 'ftp.example/plain' }],
  }) : null),
  loadEventPrivateRaw: async () => (svc.rawFails ? Promise.reject(new Error('offline')) : { meetings: [{ date: '2027-02-10' }], resources: [] }),
  saveEventPrivate: async (...args: unknown[]) => { svc.saved.push(args); },
}));

const show = () => render(<MemoryRouter><TraineeArea eventId="2027-02-20-m--hike" /></MemoryRouter>);

describe('trainees-only meeting links and materials', () => {
  beforeEach(() => Object.assign(svc, { signedIn: true, onRoster: true, groups: [], rawFails: false, saved: [] }));

  it('shows meetings and https materials to trainees on the roster', async () => {
    show();
    expect(await screen.findByRole('link', { name: 'Join online' })).toHaveAttribute('href', 'https://meet.example/x');
    expect(screen.getByRole('link', { name: 'Module 1' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bad' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Edit meetings/)).not.toBeInTheDocument();
  });

  it('tells people not on the roster what they will see', async () => {
    svc.onRoster = false;
    show();
    expect(await screen.findByText(/once you’re on this session’s trainee list/)).toBeInTheDocument();
  });

  it('asks signed-out visitors to sign in', () => {
    svc.signedIn = false;
    show();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account/sign-in');
  });

  it('lets TCom save the meetings and materials', async () => {
    svc.groups = ['tcom'];
    show();
    fireEvent.click(await screen.findByText(/Edit meetings and training materials/));
    fireEvent.click(await screen.findByRole('button', { name: 'Save meetings and training materials' }));
    await vi.waitFor(() => expect(svc.saved).toHaveLength(1));
    expect(svc.saved[0]).toEqual(['2027-02-20-m--hike', { meetings: [{ date: '2027-02-10', time: '', location: '', link: '', notes: '' }], resources: [] }]);
    expect(await screen.findByRole('status')).toHaveTextContent('Saved.');
  });

  it('offers no empty form to overwrite saved links when loading them fails', async () => {
    svc.groups = ['tcom'];
    svc.rawFails = true;
    show();
    expect(await screen.findByText(/Could not load the saved meetings/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save meetings/ })).not.toBeInTheDocument();
  });
});