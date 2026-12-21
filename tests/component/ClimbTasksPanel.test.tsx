import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ClimbTasksPanel from '../../src/frontend/components/admin/ClimbTasksPanel';

const svc = vi.hoisted(() => ({ saved: [] as { title: string; dueDate: string; link: string }[] }));
vi.mock('../../src/frontend/services/tasks', () => ({
  loadClimbTasks: async () => [],
  loadTemplates: async () => [{ id: 'tp1', name: 'Climb prep', rows: [{ title: 'Book van', committee: 'execom', daysBefore: 7, notes: '' }, { title: 'Post poster', committee: 'execom', daysBefore: -1, notes: '' }] }],
  saveTask: async (_a: unknown, input: { title: string; dueDate: string; link: string }) => { svc.saved.push(input); },
}));

const account = { uid: 'a1', email: 'a@x.com', role: 'admin', emailVerified: true, groups: [] } as never;

describe('climb tasks from a template (ADR 0025)', () => {
  it('adds the template tasks linked to the climb, due before it starts', async () => {
    render(<MemoryRouter><ClimbTasksPanel climbId="c1" start="2027-01-20" account={account} /></MemoryRouter>);
    fireEvent.change(await screen.findByLabelText('Add tasks from a template'), { target: { value: 'tp1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add 2 tasks' }));
    await vi.waitFor(() => expect(svc.saved.map((t) => [t.title, t.dueDate, t.link])).toEqual([['Book van', '2027-01-13', '/climbs/c1'], ['Post poster', '', '/climbs/c1']]));
  });
});
