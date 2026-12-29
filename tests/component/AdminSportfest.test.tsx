import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminSportfestPage from '../../src/frontend/pages/AdminSportfestPage';
import { manilaYear } from '../../src/frontend/lib/manila';

const svc = vi.hoisted(() => ({ removed: [] as string[] }));
const year = manilaYear(new Date());
vi.mock('../../src/frontend/components/admin/RegistrationTable', () => ({ AdminGate: ({ children }: { children: (a: unknown) => unknown }) => children({ uid: 'a1', role: 'admin' }) }));
vi.mock('../../src/frontend/services/sportfest', () => ({
  loadGames: async () => [{ id: 'g1', name: 'Tug of war', category: 'Sports', date: '', status: 'completed', gameClass: 'A', maxPoints: 10, year }],
  loadScores: async () => [],
  removeGame: async (g: { id: string }) => { svc.removed.push(g.id); },
  saveGame: async () => undefined, saveResults: async () => undefined, publishLive: async () => undefined,
}));

describe('sportfest admin', () => {
  it('flags a finished game without results and asks before deleting it', async () => {
    render(<MemoryRouter><AdminSportfestPage /></MemoryRouter>);
    expect(await screen.findByText('⚠ Completed, no results yet')).toBeInTheDocument();
    expect(screen.getByText('Completed, no results').closest('li')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(svc.removed).toEqual([]);
    const dialog = within(screen.getByRole('dialog', { name: 'Delete Tug of war?' }));
    expect(dialog.getByText(/results are deleted too/)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Delete game' }));
    await vi.waitFor(() => expect(svc.removed).toEqual(['g1']));
  });
});
