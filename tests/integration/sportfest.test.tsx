import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ state: { status: 'signedOut' } as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => who.state }));
vi.mock('../../src/frontend/services/sportfest', () => ({
  loadGames: async () => [
    { id: 'g1', name: 'Tug of war', category: 'Sports', date: 'May 9', status: 'completed', gameClass: 'B', maxPoints: 20, year: 2026 },
    { id: 'g2', name: 'Fire making', category: 'Skills', date: '', status: 'upcoming', gameClass: 'A', maxPoints: 10, year: 2026 },
  ],
  loadScores: async () => [
    { id: 's1', gameId: 'g1', tribe: 'Badjao', placement: 1, points: 20 },
    { id: 's2', gameId: 'g1', tribe: 'Aeta', placement: 2, points: 15 },
  ],
  loadLive: async (year: number) => ({
    year, at: 0,
    games: [
      { id: 'g1', name: 'Tug of war', category: 'Sports', date: 'May 9', status: 'completed', gameClass: 'B', maxPoints: 20, year },
      { id: 'g2', name: 'Fire making', category: 'Skills', date: '', status: 'ongoing', gameClass: 'A', maxPoints: 10, year },
    ],
    scores: [{ id: 's1', gameId: 'g1', tribe: 'Badjao', placement: 1, points: 20 }, { id: 's3', gameId: 'g1', tribe: 'Aeta', placement: 1, points: 20 }],
  }),
}));

describe('Sportfest scoreboard', () => {
  it('asks signed-out visitors to sign in and shows no scores', async () => {
    who.state = { status: 'signedOut' };
    renderAt('/activities/sportfest');
    expect(await screen.findByText(/for signed-in members/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Overall standings' })).not.toBeInTheDocument();
  });

  it('shows standings, results of played games and the scoring system to a signed-in member', async () => {
    who.state = { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } };
    renderAt('/activities/sportfest');
    expect(await screen.findByRole('heading', { name: 'Overall standings' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sportfest 2026' })).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 games done · Badjao leads with 20 points/)).toBeInTheDocument();
    const results = screen.getByRole('table', { name: 'Game results by tribe, 2026' });
    expect(within(results).getByRole('row', { name: /Tug of war/ })).toBeInTheDocument();
    expect(within(results).queryByRole('row', { name: /Fire making/ })).not.toBeInTheDocument(); // upcoming: no results yet
    expect(within(screen.getByRole('table', { name: 'Games still to play' })).getByRole('row', { name: /Fire making.*To be announced/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(screen.getByText('Scoring system')).toBeInTheDocument();
    expect(screen.getAllByText(/20 pts/).length).toBeGreaterThan(0);
  });

  it('Refresh reads the year summary and shows live games', async () => {
    who.state = { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } };
    vi.setSystemTime(new Date('2026-06-01T04:00:00Z'));
    renderAt('/activities/sportfest');
    fireEvent.click(await screen.findByRole('button', { name: 'Refresh' }, { timeout: 5000 }));
    expect(await screen.findByText(/Live · updates every 30 s/)).toBeInTheDocument();
    expect(screen.getByText(/live now: Fire making/)).toBeInTheDocument();
    expect(screen.getByText(/Aeta leads with 20 points|Badjao leads with 20 points/)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('says when a year has no games yet and links the latest results', async () => {
    who.state = { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } };
    vi.setSystemTime(new Date('2027-02-01T04:00:00Z'));
    renderAt('/activities/sportfest?year=2027');
    expect(await screen.findByRole('heading', { name: 'Sportfest 2027' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See 2026 results' })).toHaveAttribute('href', '/activities/sportfest?year=2026');
    expect(screen.getByLabelText('Year')).toHaveValue('2027');
    vi.useRealTimers();
  });
});
