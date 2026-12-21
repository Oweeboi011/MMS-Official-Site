import { fireEvent, render, screen, within } from '@testing-library/react';
import MyWork from '../../src/frontend/components/tasks/MyWork';
import type { Task } from '../../src/frontend/data/tasks';

const mk = (id: string, extra: Partial<Task> = {}): Task => ({ id, title: id, committee: 'execom', status: 'todo', ownerUid: '', ownerName: '', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedAt: 0, updatedByName: '', ...extra });
const today = '2026-11-23';

describe('MyWork', () => {
  const rows = [
    mk('Own task', { ownerUid: 'u1', dueDate: '2026-11-01', checklist: '[ ] Call hall\t\tu2 Ben\n[ ] Pay deposit\n[x] Pick date\t\tu1 Ana' }),
    mk('Helping', { ownerUid: 'u2', checklist: '[ ] Print forms\t\tu1 Ana\n[ ] Bring tables\t\tu3 Cara' }),
  ];

  it('shows counts and a card per task, with every open sub-task for the owner and only mine for a helper', () => {
    render(<MyWork tasks={rows} uid="u1" today={today} onOpen={() => {}} onShowAll={() => {}} />);
    const counts = screen.getByRole('region', { name: 'Assigned to me' }).querySelector('dl') as HTMLElement;
    expect(within(counts).getByText('Open').nextSibling).toHaveTextContent('2');
    expect(within(counts).getByText('Overdue').nextSibling).toHaveTextContent('1');
    expect(within(counts).getByText('Checklist items').nextSibling).toHaveTextContent('1');
    const own = screen.getByRole('list', { name: 'Open sub-tasks of Own task' });
    expect(within(own).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Call hall · Ben', 'Pay deposit · Unassigned']);
    const helping = screen.getByRole('list', { name: 'Open sub-tasks of Helping' });
    expect(within(helping).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Print forms · You']);
    expect(screen.getByText('You own it')).toBeInTheDocument();
    expect(screen.getByText('Your checklist')).toBeInTheDocument();
  });

  it('opens a task from its card and asks to filter to my tasks', () => {
    const onOpen = vi.fn();
    const onShowAll = vi.fn();
    render(<MyWork tasks={rows} uid="u1" today={today} onOpen={onOpen} onShowAll={onShowAll} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Helping' }));
    expect(onOpen).toHaveBeenCalledWith(rows[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Show my tasks' }));
    expect(onShowAll).toHaveBeenCalled();
  });

  it('says so when nothing is assigned', () => {
    render(<MyWork tasks={rows} uid="u9" today={today} onOpen={() => {}} onShowAll={() => {}} />);
    expect(screen.getByText('Nothing assigned to you right now.')).toBeInTheDocument();
  });
});
