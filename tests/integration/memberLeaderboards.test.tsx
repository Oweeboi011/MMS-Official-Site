import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ state: { status: 'signedOut' } as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => who.state }));
const board = (title: string, leaders: { uid: string; name: string; count: number; label: string }[]) => ({ title, leaders });
vi.mock('../../src/frontend/services/memberBoards', () => ({
  loadBoards: async () => ({
    at: 0,
    periods: {
      all: [board('Most climbs joined', [{ uid: 'a', name: 'Ana Cruz', count: 30, label: '30 climbs' }])],
      '12m': [],
      year: [board('Most climbs joined', [{ uid: 'b', name: 'Ben Reyes', count: 6, label: '6 climbs' }, { uid: 'u1', name: 'Cara Lim', count: 4, label: '4 climbs' }]), board('Most talks given', []), { title: 'Most active batch', team: true, leaders: [{ uid: 'batch-2026', name: 'Batch 2026', count: 30, label: '30 climbs' }] }],
    },
    people: { b: { uid: 'b', name: 'Ben Reyes', stage: 'Guest', batch: '', climbs: 6, led: 0, trained: 0, talks: 0, mountains: 4, recent: [{ title: 'Mt. Pulag', date: 'Mar 1' }] } },
  }),
}));
const member = { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } };

describe('members: climb leaderboards', () => {
  it('asks signed-out visitors to sign in', async () => {
    who.state = { status: 'signedOut' };
    renderAt('/community/leaderboards');
    expect(await screen.findByText(/leaderboards are for signed-in members/, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('shows this year by default and switches period', async () => {
    who.state = member;
    renderAt('/community/leaderboards');
    fireEvent.click(await screen.findByRole('button', { name: 'Ben Reyes' }, { timeout: 5000 }));
    const peek = screen.getByRole('dialog', { name: 'Ben Reyes' });
    expect(peek).toHaveTextContent('Mt. Pulag');
    expect(peek).toHaveTextContent('4Mountains');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(screen.getByText('(you)')).toBeInTheDocument();
    expect(screen.getByText('You: #2 Most climbs joined.')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Place 1')).toHaveLength(2); // Ben on climbs, Batch 2026
    expect(screen.getByRole('heading', { name: 'Climbing' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Most active batch' })).toHaveTextContent(/’26.*Batch 2026/);
    expect(screen.getByRole('region', { name: 'Most talks given' })).toHaveTextContent('No one yet.');
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'all' } });
    expect(screen.getByText('Ana Cruz')).toBeInTheDocument();
    expect(screen.queryByText('Ben Reyes')).not.toBeInTheDocument();
  });

  it('teases this year\u2019s top climbers on the upcoming climbs page', async () => {
    who.state = member;
    renderAt('/activities/upcoming');
    expect(await screen.findByText(/Ben Reyes \(6\) · Cara Lim \(4\)/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See all leaderboards' })).toHaveAttribute('href', '/community/leaderboards');
  });
});
