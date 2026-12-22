import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const who = vi.hoisted(() => ({ state: { status: 'signedOut' } as Record<string, unknown> }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => who.state }));
const saved = vi.hoisted(() => ({ results: [] as unknown[], games: [] as unknown[] }));
vi.mock('../../src/frontend/services/sportfest', () => ({
  saveResults: async (g: unknown, p: unknown) => { saved.results.push([g, p]); },
  saveGame: async (id: string, input: unknown) => { saved.games.push([id, input]); },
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

  it('lets an admin start a game and save its scores from the board', async () => {
    who.state = { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'admin', emailVerified: true } };
    renderAt('/activities/sportfest');
    const upcoming = await screen.findByRole('table', { name: 'Games still to play' }, { timeout: 5000 });
    fireEvent.click(within(upcoming).getByRole('button', { name: 'Start (Live now)' }));
    await vi.waitFor(() => expect(saved.games).toEqual([['g2', expect.objectContaining({ status: 'ongoing', name: 'Fire making' })]]));
    fireEvent.click(within(screen.getByRole('table', { name: 'Game results by tribe, 2026' })).getByRole('button', { name: 'Scores' }));
    fireEvent.change(await screen.findByLabelText('Tasaday'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save results' }));
    await vi.waitFor(() => expect(saved.results).toHaveLength(1));
    expect(saved.results[0]).toEqual([expect.objectContaining({ id: 'g1' }), { Aeta: 2, Badjao: 1, Mangyan: null, Tasaday: 3 }]);
    expect(screen.getByRole('link', { name: 'Manage games' })).toHaveAttribute('href', '/admin/sportfest');
  });

  it('shows no score controls to members', async () => {
    who.state = { status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true } };
    renderAt('/activities/sportfest');
    await screen.findByRole('heading', { name: 'Overall standings' }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Scores' })).not.toBeInTheDocument();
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
