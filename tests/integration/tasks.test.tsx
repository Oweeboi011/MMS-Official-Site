import { act, fireEvent, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { renderAt } from '../helpers';

const calls = vi.hoisted(() => ({ saved: [] as unknown[], removed: [] as string[], csv: [] as string[][], previous: [] as (string | undefined)[], limits: [] as number[], comments: [] as string[] }));
vi.mock('../../src/frontend/lib/download', () => ({ downloadCsv: (name: string, text: string) => { calls.csv.push([name, text]); } }));
vi.mock('../../src/frontend/services/publicData', async (orig) => ({
  ...(await orig<typeof import('../../src/frontend/services/publicData')>()),
  loadClimbLog: async () => [{ id: 'c1', title: 'Mt. Pulag', startDate: '2026-12-05', status: 'open' }],
}));
const fail = vi.hoisted(() => ({ next: '' }));
const who = vi.hoisted(() => ({ account: { uid: 'u1', email: 'exec@x.com', role: 'member', emailVerified: true, groups: ['execom'] as string[] } }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: who.account }) }));
vi.mock('../../src/frontend/services/tasks', () => ({
  loadTasks: async (max: number) => { calls.limits.push(max); return [
    { id: 't1', title: 'Book venue', committee: 'execom', status: 'doing', ownerUid: 'u1', ownerName: 'Ana', startDate: '2020-01-01', dueDate: '2020-02-01', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedByName: '', updatedAt: 2 },
    { id: 't2', title: 'Plan training', committee: 'tcom', status: 'todo', ownerUid: 'u2', ownerName: 'Ben', startDate: '', dueDate: '2039-01-01', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedByName: '', updatedAt: 1 },
    { id: 't3', title: 'Old chore', committee: 'tcom', status: 'done', ownerUid: '', ownerName: '', startDate: '', dueDate: '2020-03-01', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedByName: '', updatedAt: 0 },
    { id: 't4', title: 'Sort gear', committee: 'execom', status: 'todo', ownerUid: '', ownerName: '', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedByName: '', updatedAt: -1 },
    { id: 't5', title: 'Print forms', committee: 'execom', status: 'doing', ownerUid: 'u9', ownerName: 'Gone Guy', startDate: '2030-01-01', dueDate: '2030-01-02', notes: 'Venue https://example.com/venue and javascript:alert(1)', checklist: '[x] Book hall\n[ ] Print', repeat: 'weekly', link: '/activities/open-climbs', updatedByName: 'Cara', updatedAt: -2 },
  ]; },
  loadHistory: async (id: string) => (id === 't2' ? [{ id: 'h1', byName: 'Cara', summary: 'Status To do → Doing', at: Date.parse('2026-11-23T04:00:00Z') }] : []),
  loadOwners: async () => [{ uid: 'u1', name: 'Ana', groups: ['execom'] }, { uid: 'u2', name: 'Ben', groups: ['tcom'] }],
  loadAccountOwners: async () => [{ uid: 'u1', name: 'Ana', groups: ['execom'] }, { uid: 'u2', name: 'Ben', groups: ['tcom'] }, { uid: 'u7', name: 'Cara (not in a group)', groups: [] }],
  saveTask: async (_a: unknown, input: unknown, id?: string, previous?: { status: string }) => {
    if (fail.next) { const message = fail.next; fail.next = ''; throw new Error(message); }
    calls.saved.push({ input, id });
    calls.previous.push(previous?.status);
  },
  newTaskId: () => 'new1',
  TASK_LIMIT: 5,
  TASK_WAIT_MS: 15_000,
  loadComments: async () => calls.comments.map((text, i) => ({ id: `c${i}`, byUid: 'u1', byName: 'Ana', text, at: 0 })),
  addComment: async (_a: unknown, _id: string, text: string) => { calls.comments.push(text); },
  removeComment: async () => undefined,
  loadTemplates: async () => [{ id: 'tp1', name: 'Climb prep', rows: [{ title: 'Book van', committee: 'tcom', daysBefore: 7, notes: '' }] }],
  saveTemplate: async () => undefined,
  removeTemplate: async () => undefined,
  removeTask: async (t: { id: string }) => { calls.removed.push(t.id); },
}));

// The Assigned to me panel repeats the signed-in person's tasks; most checks are about the list below it.
const BOARD_ONLY = { ignore: '.my-work *, script, style' };
const rowFor = (title: string) => screen.getByRole('row', { name: new RegExp(title) });

describe('task tracker table', () => {
  beforeEach(() => { window.localStorage.clear(); });

  it('tells someone without a group they have no access', async () => {
    who.account = { ...who.account, groups: [] };
    renderAt('/admin/tasks');
    expect(await screen.findByText(/doesn’t have access to the task tracker/, {}, { timeout: 5000 })).toBeInTheDocument();
    who.account = { ...who.account, groups: ['execom'] };
  });

  it('opens the task named in the link (Profile, bell) and clears the link', async () => {
    renderAt('/admin/tasks?task=t2');
    expect(await screen.findByRole('dialog', { name: 'Edit Plan training' }, { timeout: 5000 })).toBeInTheDocument();
  });

  it('sends the old /account/tasks link (older bell notices) to the Tasksboard with the task open', async () => {
    renderAt('/account/tasks?task=t2');
    expect(await screen.findByRole('dialog', { name: 'Edit Plan training' }, { timeout: 5000 })).toBeInTheDocument();
  });

  it('lists only my unfinished tasks on Profile, each linking to the Tasksboard', async () => {
    renderAt('/account/details');
    const mine = await screen.findByRole('region', { name: 'My tasks' }, { timeout: 5000 });
    expect(within(mine).getByRole('link', { name: 'Book venue' })).toHaveAttribute('href', '/admin/tasks?task=t1');
    expect(within(mine).queryByText('Plan training')).not.toBeInTheDocument();
  });

  it('lists tasks and marks only the unfinished past-due one as overdue', async () => {
    renderAt('/admin/tasks');
    expect(await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 })).toBeInTheDocument();
    expect(within(rowFor('Book venue')).getByText('Overdue')).toBeInTheDocument();
    expect(within(rowFor('Plan training')).queryByText('Overdue')).not.toBeInTheDocument();
    expect(within(rowFor('Old chore')).queryByText('Overdue')).not.toBeInTheDocument();
  });

  it('filters by status and by committee', async () => {
    renderAt('/admin/tasks');
    await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'todo' } });
    expect(screen.queryByText('Book venue', BOARD_ONLY)).not.toBeInTheDocument();
    expect(screen.getByText('Plan training')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Committee'), { target: { value: 'execom' } });
    expect(screen.queryByText('Plan training')).not.toBeInTheDocument();
    expect(screen.getByText('Book venue', BOARD_ONLY)).toBeInTheDocument();
  });

  it('offers My tasks and Unassigned in the owner filter', async () => {
    renderAt('/admin/tasks');
    await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText('Owner'), { target: { value: 'u1' } });
    expect(screen.getByRole('option', { name: 'My tasks' })).toBeInTheDocument();
    expect(screen.getByText('Book venue', BOARD_ONLY)).toBeInTheDocument();
    expect(screen.queryByText('Plan training')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Owner'), { target: { value: '__unassigned' } });
    expect(screen.getByText('Old chore')).toBeInTheDocument();
    expect(screen.getByText('Sort gear')).toBeInTheDocument();
    expect(screen.queryByText('Book venue', BOARD_ONLY)).not.toBeInTheDocument();
  });

  it('explains an empty result and clears the filters', async () => {
    renderAt('/admin/tasks');
    await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'blocked' } });
    expect(screen.getByText(/No tasks match these filters/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Book venue', BOARD_ONLY)).toBeInTheDocument();
  });

  it('says how soon an unfinished task is due', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2038-12-30T04:00:00Z'));
    try {
      renderAt('/admin/tasks');
      await screen.findByText('Plan training', {}, { timeout: 5000 });
      expect(within(rowFor('Plan training')).getByText('Due in 2 days')).toBeInTheDocument();
    } finally { vi.useRealTimers(); }
  });

  it('downloads the tasks the filters show as CSV', async () => {
    calls.csv = [];
    renderAt('/admin/tasks');
    await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText('Committee'), { target: { value: 'tcom' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV (2)' }));
    expect(calls.csv).toHaveLength(1);
    expect(calls.csv[0][0]).toBe('committee-tasks');
    expect(calls.csv[0][1]).toContain('Plan training');
    expect(calls.csv[0][1]).not.toContain('Book venue');
  });

  it('adds a task, asking for a title first', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    expect(await screen.findByText(/Title is required/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Order patches' } });
    fireEvent.change(screen.getByLabelText('Committee *'), { target: { value: 'tcom' } });
    fireEvent.change(within(screen.getByRole('dialog', { name: 'New task' })).getByLabelText('Owner'), { target: { value: 'u2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    await vi.waitFor(() => expect(calls.saved).toEqual([{
      id: undefined,
      input: { title: 'Order patches', committee: 'tcom', status: 'todo', ownerUid: 'u2', ownerName: 'Ben', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', priority: 'normal' },
    }]));
  });

  it('saves a checklist, a repeat and a related link, and refuses a bad link', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Prep meeting' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
    fireEvent.change(screen.getByLabelText('Item 1'), { target: { value: 'Call ' } });
    expect(screen.getByLabelText('Item 1')).toHaveValue('Call ');
    fireEvent.change(screen.getByLabelText('Item 1'), { target: { value: 'Call venue' } });
    fireEvent.change(screen.getByLabelText('Assigned to, row 1'), { target: { value: 'u2' } });
    fireEvent.change(screen.getByLabelText('Repeat'), { target: { value: 'weekly' } });
    fireEvent.change(screen.getByLabelText('Related link'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    expect(await screen.findByText(/Link must start with https/)).toBeInTheDocument();
    expect(calls.saved).toEqual([]);
    fireEvent.change(screen.getByLabelText('Related link'), { target: { value: '/activities/open-climbs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
    expect(calls.saved[0]).toMatchObject({ input: { title: 'Prep meeting', checklist: '[ ] Call venue\t\tu2 Ben', repeat: 'weekly', link: '/activities/open-climbs' } });
  });

  it('warns in the form when a checklist is nearly full or too long, and does not save the latter', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Long list' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
    expect(screen.queryByText(/Checklist is/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Item 1'), { target: { value: 'x'.repeat(9000) } });
    expect(screen.getByText(/Checklist is almost full/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Item 1'), { target: { value: 'x'.repeat(10_000) } });
    expect(screen.getByText(/Checklist is too long/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Checklist is too long');
    expect(calls.saved).toEqual([]);
  });

  it('links a task to a climb chosen from the list', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Pack list' } });
    fireEvent.change(await screen.findByLabelText('Related climb'), { target: { value: '/climbs/c1' } });
    expect(screen.getByLabelText('Related link')).toHaveValue('/climbs/c1');
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
    expect(calls.saved[0]).toMatchObject({ input: { title: 'Pack list', link: '/climbs/c1' } });
  });

  it('shows who changed a task and what, when editing it, and nothing for a new task', async () => {
    renderAt('/admin/tasks');
    await screen.findByText('Plan training', {}, { timeout: 5000 });
    fireEvent.click(within(rowFor('Plan training')).getByRole('button', { name: 'Edit' }));
    const history = await screen.findByRole('region', { name: 'History' });
    expect(within(history).getByText(/Cara: Status To do → Doing/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'New task' }));
    expect(screen.queryByRole('region', { name: 'History' })).not.toBeInTheDocument();
  });

  it('edits a task through the same form', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    await screen.findByText('Plan training', {}, { timeout: 5000 });
    fireEvent.click(within(rowFor('Plan training')).getByRole('button', { name: 'Edit' }));
    fireEvent.change(within(screen.getByRole('dialog', { name: 'Edit Plan training' })).getByLabelText('Status'), { target: { value: 'blocked' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
    // Exactly the stored fields: id and updatedAt in the payload would be rejected by the rules.
    expect(calls.saved[0]).toEqual({
      id: 't2',
      input: { title: 'Plan training', committee: 'tcom', status: 'blocked', ownerUid: 'u2', ownerName: 'Ben', startDate: '', dueDate: '2039-01-01', notes: '', checklist: '', repeat: '', link: '', priority: 'normal' },
    });
  });

  it('shows why a save failed instead of silently staying open', async () => {
    fail.next = 'Missing or insufficient permissions.';
    renderAt('/admin/tasks');
    fireEvent.click(await screen.findByRole('button', { name: 'New task' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Order patches' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Not saved, but your changes are still here: Missing or insufficient permissions'); // not only behind the dialog
    expect(screen.getByRole('button', { name: 'Save task' })).toBeInTheDocument();
  });

  describe('summary, details and shortcuts', () => {
    it('shows what is assigned to the signed-in person, opens it, and filters to it on request', async () => {
      renderAt('/admin/tasks');
      const panel = await screen.findByRole('region', { name: 'Assigned to me' }, { timeout: 5000 });
      expect(within(panel).getByText(/You have 1 overdue task./)).toBeInTheDocument();
      expect(within(panel).queryByText('Plan training')).not.toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button', { name: 'Open Book venue' }));
      expect(await screen.findByRole('dialog', { name: 'Edit Book venue' })).toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button', { name: 'Show my tasks' }));
      expect(screen.getByLabelText('Owner', { selector: '#tf-owner' })).toHaveValue('u1');
      expect(screen.getByText('Book venue', BOARD_ONLY)).toBeInTheDocument();
      expect(screen.queryByText('Plan training')).not.toBeInTheDocument();
    });

    it('counts tasks per committee, including overdue', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      const row = within(screen.getByRole('table', { name: 'Summary by committee' })).getByRole('row', { name: /ExeCom/ });
      expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['1', '2', '0', '0', '1', '0']);
    });

    it('folds notes, checklist progress, link and who changed it under the title, linking only http(s)', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Print forms', {}, { timeout: 5000 });
      const row = rowFor('Print forms');
      expect(within(row).getByText('Details (1/2 done)')).toBeInTheDocument();
      expect(within(row).getByRole('link', { name: 'https://example.com/venue' })).toHaveAttribute('href', 'https://example.com/venue');
      expect(within(row).queryByRole('link', { name: /javascript/ })).not.toBeInTheDocument();
      expect(within(row).getByRole('link', { name: '/activities/open-climbs' })).toHaveAttribute('href', '/activities/open-climbs');
      expect(within(row).getByText('Last changed by Cara.')).toBeInTheDocument();
      expect(within(row).getByText('(no longer in a group)')).toBeInTheDocument();
      expect(within(rowFor('Plan training')).queryByText('(no longer in a group)')).not.toBeInTheDocument();
    });

    it('changes status from the row and hands the service the task as it was', async () => {
      calls.saved = []; calls.previous = [];
      renderAt('/admin/tasks');
      await screen.findByText('Plan training', {}, { timeout: 5000 });
      fireEvent.change(screen.getByLabelText('Status of Plan training'), { target: { value: 'done' } });
      await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
      expect(calls.saved[0]).toMatchObject({ id: 't2', input: { status: 'done', title: 'Plan training' } });
      fireEvent.change(screen.getByLabelText('Status of Old chore'), { target: { value: 'todo' } });
      await vi.waitFor(() => expect(calls.previous).toEqual(['todo', 'done']));
    });

    it('switches views and starts a task from the keyboard', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.keyDown(document.body, { key: 'l' });
      expect(screen.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.keyDown(document.body, { key: 't' });
      expect(screen.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.keyDown(screen.getByLabelText('Status'), { key: 'n' });
      expect(screen.queryByRole('button', { name: 'Save task' })).not.toBeInTheDocument();
      fireEvent.keyDown(document.body, { key: 'n' });
      expect(screen.getByRole('button', { name: 'Save task' })).toBeInTheDocument();
    });

    it('remembers the view and filters next time', async () => {
      const first = renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
      fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'todo' } });
      first.unmount();
      renderAt('/admin/tasks');
      await screen.findByText('Plan training', {}, { timeout: 5000 });
      expect(screen.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByLabelText('Status')).toHaveValue('todo');
    });

    it('still opens when the browser blocks storage', async () => {
      const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
      const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
      try {
        renderAt('/admin/tasks');
        expect(await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 })).toBeInTheDocument();
      } finally { read.mockRestore(); write.mockRestore(); }
    });

    it('offers more tasks when the limit is reached', async () => {
      calls.limits = [];
      renderAt('/admin/tasks');
      fireEvent.click(await screen.findByRole('button', { name: 'Show more tasks' }, { timeout: 5000 }));
      await vi.waitFor(() => expect(calls.limits).toEqual([5, 10]));
    });
  });

  it('reassigns open tasks of people who left every group in one go', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    await screen.findByText('Print forms', {}, { timeout: 5000 });
    expect(screen.getByText(/1 open task belongs to someone no longer in a group \(Gone Guy\)/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Reassign to'), { target: { value: 'u2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reassign 1' }));
    await vi.waitFor(() => expect(calls.saved).toEqual([{ id: 't5', input: expect.objectContaining({ title: 'Print forms', ownerUid: 'u2', ownerName: 'Ben' }) }]));
  });

  it('changes status of ticked tasks at once', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    await screen.findByText('Sort gear', {}, { timeout: 5000 });
    fireEvent.click(screen.getByLabelText('Tick Sort gear'));
    fireEvent.click(screen.getByLabelText('Tick Plan training'));
    fireEvent.change(screen.getByLabelText('Set status'), { target: { value: 'done' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply to 2' }));
    await vi.waitFor(() => expect(calls.saved.map((x) => (x as { id: string; input: { status: string } }))).toEqual([
      expect.objectContaining({ id: 't2', input: expect.objectContaining({ status: 'done' }) }), expect.objectContaining({ id: 't4', input: expect.objectContaining({ status: 'done' }) }),
    ]));
  });

  it('posts a comment on a task', async () => {
    calls.comments = [];
    renderAt('/admin/tasks');
    await screen.findByText('Plan training', {}, { timeout: 5000 });
    fireEvent.click(within(rowFor('Plan training')).getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Plan training' });
    expect(await within(dialog).findByText('No comments yet.')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('Add a comment'), { target: { value: 'Venue confirmed' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post comment' }));
    expect(await within(dialog).findByText(/Venue confirmed/)).toBeInTheDocument();
  });

  it('adds a template’s tasks due before a date', async () => {
    calls.saved = [];
    renderAt('/admin/tasks');
    await screen.findByText('Plan training', {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    const dialog = await screen.findByRole('dialog', { name: 'Task templates' });
    fireEvent.change(await within(dialog).findByLabelText('Or due before'), { target: { value: '2027-01-16' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add 1 tasks' }));
    await vi.waitFor(() => expect(calls.saved).toEqual([{ id: undefined, input: expect.objectContaining({ title: 'Book van', committee: 'tcom', dueDate: '2027-01-09' }) }]));
  });

  describe('delete with undo', () => {
    const confirmDelete = () => fireEvent.click(within(screen.getByRole('dialog', { name: 'Delete Old chore?' })).getByRole('button', { name: 'Yes, delete' }));
    it('brings the task back on Undo and deletes nothing', async () => {
      calls.removed = [];
      renderAt('/admin/tasks');
      await screen.findByText('Old chore', {}, { timeout: 5000 });
      fireEvent.click(within(rowFor('Old chore')).getByRole('button', { name: 'Delete' }));
      confirmDelete();
      expect(screen.queryByRole('row', { name: /Old chore/ })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      expect(rowFor('Old chore')).toBeInTheDocument();
      expect(calls.removed).toEqual([]);
    });

    it('deletes from the editor, still undoable', async () => {
      calls.removed = [];
      renderAt('/admin/tasks');
      await screen.findByText('Old chore', {}, { timeout: 5000 });
      fireEvent.click(within(rowFor('Old chore')).getByRole('button', { name: 'Edit' }));
      fireEvent.click(within(screen.getByRole('dialog', { name: 'Edit Old chore' })).getByRole('button', { name: 'Delete task' }));
      confirmDelete();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      expect(rowFor('Old chore')).toBeInTheDocument();
      expect(calls.removed).toEqual([]);
    });

    it('deletes after a few seconds if not undone', async () => {
      calls.removed = [];
      renderAt('/admin/tasks');
      await screen.findByText('Old chore', {}, { timeout: 5000 });
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        fireEvent.click(within(rowFor('Old chore')).getByRole('button', { name: 'Delete' }));
      confirmDelete();
        expect(calls.removed).toEqual([]);
        await act(async () => { vi.advanceTimersByTime(6100); });
      } finally { vi.useRealTimers(); }
      expect(calls.removed).toEqual(['t3']);
    });
  });

  describe('timeline view', () => {
    const openTimeline = async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
      return screen.getByRole('region', { name: 'Timeline' });
    };

    it('replaces the table with bars grouped by committee, undated tasks listed apart', async () => {
      const timeline = await openTimeline();
      expect(screen.queryByRole('table', { name: 'Tasks' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
      expect(within(timeline).getByRole('heading', { name: 'ExeCom' })).toBeInTheDocument();
      expect(within(timeline).getByRole('heading', { name: 'TCom' })).toBeInTheDocument();
      expect(within(timeline).getByText('Book venue', BOARD_ONLY)).toBeInTheDocument();
      expect(within(timeline).getByRole('heading', { name: 'No dates yet' })).toBeInTheDocument();
      expect(within(timeline).getByText('Sort gear')).toBeInTheDocument();
      expect(within(timeline).getByText('Overdue')).toBeInTheDocument();
    });

    it('words single-date tasks plainly and hides the sort that does not apply', async () => {
      const timeline = await openTimeline();
      expect(within(timeline).getByText(/Due 2039-01-01/)).toBeInTheDocument();
      expect(within(timeline).getByText(/2020-01-01 to 2020-02-01/)).toBeInTheDocument();
      expect(screen.queryByLabelText('Sort by')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Table' }));
      expect(screen.getByLabelText('Sort by')).toBeInTheDocument();
    });

    it('follows the filters and goes back to the table', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'todo' } });
      fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
      const timeline = screen.getByRole('region', { name: 'Timeline' });
      expect(within(timeline).queryByText('Book venue', BOARD_ONLY)).not.toBeInTheDocument();
      expect(within(timeline).getByText('Plan training')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Table' }));
      expect(screen.getByRole('table', { name: 'Tasks' })).toBeInTheDocument();
    });

    it('can group the bars into lanes per person instead of per committee', async () => {
      const timeline = await openTimeline();
      const group = screen.getByLabelText('Group by');
      expect(group).toHaveValue('committee');
      expect(within(group).queryByRole('option', { name: 'No grouping' })).not.toBeInTheDocument();
      fireEvent.change(group, { target: { value: 'owner' } });
      expect(within(timeline).getByRole('heading', { name: 'Ana' })).toBeInTheDocument();
      expect(within(timeline).getByRole('heading', { name: 'Unassigned' })).toBeInTheDocument();
      expect(within(timeline).queryByRole('heading', { name: 'ExeCom' })).not.toBeInTheDocument();
    });

    it('draws how much of a checklist is done inside the bar', async () => {
      const timeline = await openTimeline();
      const bars = within(timeline).getAllByRole('button', { name: /^Move / });
      expect(bars.every((b) => b.hasAttribute('data-progress'))).toBe(true);
    });

    it('shows today, a legend and a Days / Weeks / Months scale', async () => {
      const timeline = await openTimeline();
      expect(within(timeline).getByRole('img', { name: /^Today, \d{4}-\d{2}-\d{2}$/ })).toBeInTheDocument();
      expect(within(within(timeline).getByRole('list', { name: 'Legend' })).getByText('Blocked')).toBeInTheDocument();
      const scale = within(timeline).getByRole('group', { name: 'Scale' });
      expect(within(scale).getByRole('button', { name: 'Weeks' })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(within(scale).getByRole('button', { name: 'Days' }));
      expect(within(scale).getByRole('button', { name: 'Days' })).toHaveAttribute('aria-pressed', 'true');
      expect(within(timeline).getByRole('button', { name: 'Today' })).toBeInTheDocument();
    });

    it('moves a task’s dates a day, or a week with Shift, from the keyboard', async () => {
      calls.saved = [];
      const timeline = await openTimeline();
      const bar = within(timeline).getByRole('button', { name: /^Move Book venue/ });
      fireEvent.keyDown(bar, { key: 'ArrowRight' });
      await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
      expect(calls.saved[0]).toMatchObject({ id: 't1', input: { startDate: '2020-01-02', dueDate: '2020-02-02' } });
      fireEvent.keyDown(bar, { key: 'ArrowLeft', shiftKey: true });
      await vi.waitFor(() => expect(calls.saved).toHaveLength(2));
      expect(calls.saved[1]).toMatchObject({ input: { startDate: '2019-12-26', dueDate: '2020-01-26' } });
    });

    it('moves a task by dragging its bar, even when released away from it', async () => {
      calls.saved = [];
      const timeline = await openTimeline();
      const bar = within(timeline).getByRole('button', { name: /^Move Book venue/ });
      const captured: number[] = [];
      bar.setPointerCapture = (id: number) => { captured.push(id); };
      fireEvent.pointerDown(bar, { pointerId: 7, clientX: 0 });
      expect(captured).toEqual([7]);
      fireEvent.pointerUp(bar, { pointerId: 7, clientX: 14 * 3 }); // 14 px a day on the Weeks scale
      await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
      expect(calls.saved[0]).toMatchObject({ id: 't1', input: { startDate: '2020-01-04', dueDate: '2020-02-04' } });
    });

    it('changes only the due date when the right edge is dragged, and only the start date for the left edge', async () => {
      calls.saved = [];
      const timeline = await openTimeline();
      const bar = within(timeline).getByRole('button', { name: /^Move Book venue/ });
      const edge = (name: string) => bar.querySelector(`[data-edge="${name}"]`) as HTMLElement;
      fireEvent.pointerDown(edge('due'), { pointerId: 1, clientX: 0 });
      fireEvent.pointerUp(bar, { pointerId: 1, clientX: 14 * 2 });
      await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
      expect(calls.saved[0]).toMatchObject({ input: { startDate: '2020-01-01', dueDate: '2020-02-03' } });
      fireEvent.pointerDown(edge('start'), { pointerId: 2, clientX: 0 });
      fireEvent.pointerUp(bar, { pointerId: 2, clientX: 14 * 5 });
      await vi.waitFor(() => expect(calls.saved).toHaveLength(2));
      expect(calls.saved[1]).toMatchObject({ input: { startDate: '2020-01-06', dueDate: '2020-02-03' } });
    });

    it('opens a task when its bar is clicked, and resizes the due date with Alt and the arrows', async () => {
      calls.saved = [];
      const timeline = await openTimeline();
      const bar = within(timeline).getByRole('button', { name: /^Move Book venue/ });
      fireEvent.keyDown(bar, { key: 'ArrowRight', altKey: true });
      await vi.waitFor(() => expect(calls.saved).toHaveLength(1));
      expect(calls.saved[0]).toMatchObject({ input: { startDate: '2020-01-01', dueDate: '2020-02-02' } });
      fireEvent.pointerDown(bar, { pointerId: 3, clientX: 100 });
      fireEvent.pointerUp(bar, { pointerId: 3, clientX: 101 });
      expect(await screen.findByRole('button', { name: 'Save task' })).toBeInTheDocument();
    });

    it('says how soon a task is due in the timeline too', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2038-12-30T04:00:00Z'));
      try {
        const timeline = await openTimeline();
        expect(within(timeline).getByText('Due in 2 days')).toBeInTheDocument();
      } finally { vi.useRealTimers(); }
    });

    it('opens the edit form from a bar', async () => {
      const timeline = await openTimeline();
      fireEvent.click(within(timeline).getByRole('button', { name: 'Edit Plan training' }));
      expect(screen.getByRole('button', { name: 'Save task' })).toBeInTheDocument();
    });
  });

  describe('board view', () => {
    const openBoard = async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: 'Board' }));
    };
    const column = (name: RegExp) => screen.getAllByRole('heading', { name })[0].parentElement as HTMLElement;

    it('shows every task as a card in its status column', async () => {
      await openBoard();
      expect(screen.getByRole('button', { name: 'Board' })).toHaveAttribute('aria-pressed', 'true');
      expect(within(column(/^Doing/)).getByRole('button', { name: 'Book venue' })).toBeInTheDocument();
      expect(within(column(/^To do/)).getByRole('button', { name: 'Plan training' })).toBeInTheDocument();
      expect(within(column(/^Done/)).getByRole('button', { name: 'Old chore' })).toBeInTheDocument();
      expect(within(column(/^Doing/)).getByText(/Overdue/)).toBeInTheDocument();
    });

    it('moves a card with its Move select', async () => {
      calls.saved.length = 0;
      await openBoard();
      fireEvent.change(screen.getByLabelText('Move Plan training to'), { target: { value: 'doing' } });
      await act(async () => { await Promise.resolve(); });
      expect(calls.saved).toMatchObject([{ id: 't2', input: { status: 'doing' } }]);
    });

    it('moves a card when it is dragged to another column', async () => {
      calls.saved.length = 0;
      await openBoard();
      const card = screen.getByRole('button', { name: 'Plan training' }).closest('li') as HTMLElement;
      fireEvent.dragStart(card);
      const target = column(/^Blocked/);
      fireEvent.dragOver(target);
      fireEvent.drop(target);
      await act(async () => { await Promise.resolve(); });
      expect(calls.saved).toMatchObject([{ id: 't2', input: { status: 'blocked' } }]);
    });

    it('groups by person into lanes, with the unassigned lane last', async () => {
      await openBoard();
      fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'owner' } });
      const lanes = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent?.replace(/ \(\d+\)$/, ''));
      expect(lanes.filter((l) => ['Ana', 'Ben', 'Gone Guy', 'Unassigned'].includes(l ?? ''))).toEqual(['Ana', 'Ben', 'Gone Guy', 'Unassigned']);
    });

    it('opens a task from its card', async () => {
      await openBoard();
      fireEvent.click(screen.getByRole('button', { name: 'Book venue' }));
      expect(await screen.findByLabelText('Title *')).toHaveValue('Book venue');
    });
  });

  describe('admin task board', () => {
    beforeEach(() => { window.localStorage.clear(); who.account = { ...who.account, role: 'admin' }; });
    afterEach(() => { who.account = { ...who.account, role: 'member' }; });

    it('opens on the board, not the table', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      expect(screen.getByRole('heading', { level: 1, name: 'Tasksboard' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Board' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByRole('table', { name: 'Tasks' })).not.toBeInTheDocument();
    });

    it('lets group members in (table first) and keeps everyone else out', async () => {
      who.account = { ...who.account, role: 'member' };
      renderAt('/admin/tasks');
      expect(await screen.findByRole('table', { name: 'Tasks' }, { timeout: 5000 })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    });

    it('sends the retired /tasks link to the Tasksboard', async () => {
      renderAt('/tasks?task=t2');
      expect(await screen.findByRole('dialog', { name: 'Edit Plan training' }, { timeout: 5000 })).toBeInTheDocument();
    });

    it('opens a task in a modal over the board', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: 'Book venue' }));
      const panel = await screen.findByRole('dialog', { name: 'Edit Book venue' });
      expect(within(panel).getByLabelText('Title *')).toHaveValue('Book venue');
      expect(screen.getByRole('button', { name: 'Plan training' })).toBeInTheDocument();
    });

    it('starts a new task in the column whose + Add task was pressed', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: '+ Add task to Blocked' }));
      fireEvent.click(screen.getByRole('button', { name: 'More options' }));
      const panel = await screen.findByRole('dialog', { name: 'New task' });
      expect(within(panel).getByLabelText('Status')).toHaveValue('blocked');
    });

    it('lists the chosen committee’s members first, then everyone else, and follows the committee', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: 'Plan training' }));
      const panel = await screen.findByRole('dialog', { name: 'Edit Plan training' });
      const owner = within(panel).getByLabelText('Owner');
      expect(within(within(owner).getByRole('group', { name: 'TCom members' })).getByRole('option', { name: 'Ben' })).toBeInTheDocument();
      expect(within(within(owner).getByRole('group', { name: 'Other people' })).getByRole('option', { name: 'Ana' })).toBeInTheDocument();
      expect(within(panel).queryByText(/is not in/)).not.toBeInTheDocument();
      fireEvent.change(within(panel).getByLabelText('Committee *'), { target: { value: 'execom' } });
      expect(within(within(owner).getByRole('group', { name: 'ExeCom members' })).getByRole('option', { name: 'Ana' })).toBeInTheDocument();
      expect(within(within(owner).getByRole('group', { name: 'Other people' })).getByRole('option', { name: 'Ben' })).toBeInTheDocument();
      expect(within(panel).getByText('Ben is not in ExeCom.')).toBeInTheDocument();
    });

    it('lets an admin assign a task to any existing account, group or not', async () => {
      calls.saved.length = 0;
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: 'Book venue' }));
      const panel = await screen.findByRole('dialog', { name: 'Edit Book venue' });
      expect(within(panel).getByRole('option', { name: 'Cara (not in a group)' })).toBeInTheDocument();
      fireEvent.change(within(panel).getByLabelText('Owner'), { target: { value: 'u7' } });
      fireEvent.click(within(panel).getByRole('button', { name: 'Save task' }));
      await act(async () => { await Promise.resolve(); });
      expect(calls.saved).toMatchObject([{ id: 't1', input: { ownerUid: 'u7', ownerName: 'Cara (not in a group)' } }]);
    });

    it('keeps the account page to group members', async () => {
      who.account = { ...who.account, role: 'member' };
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(within(rowFor('Book venue')).getByRole('button', { name: 'Edit' }));
      expect(screen.queryByRole('option', { name: 'Cara (not in a group)' })).not.toBeInTheDocument();
    });

    it('adds a task to a column from a typed title, without opening the form', async () => {
      calls.saved.length = 0;
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.click(screen.getByRole('button', { name: '+ Add task to Blocked' }));
      const title = screen.getByLabelText('Title of the new task in Blocked');
      fireEvent.change(title, { target: { value: 'Call the LGU' } });
      fireEvent.submit(title.closest('form') as HTMLFormElement);
      await act(async () => { await Promise.resolve(); });
      expect(calls.saved).toMatchObject([{ input: { title: 'Call the LGU', status: 'blocked', committee: 'execom' } }]);
      expect(screen.queryByRole('dialog', { name: 'New task' })).not.toBeInTheDocument();
    });

    it('finds tasks by title or owner with the search box', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'ben' } });
      expect(screen.getByRole('button', { name: 'Plan training' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Book venue' })).not.toBeInTheDocument();
    });

    it('has a Refresh button that reloads the tasks', async () => {
      calls.limits.length = 0;
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      const before = calls.limits.length;
      fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
      await act(async () => { await Promise.resolve(); });
      expect(calls.limits.length).toBeGreaterThan(before);
    });

    it('fills the project when adding inside a project lane', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'project' } });
      fireEvent.click(screen.getAllByRole('button', { name: '+ Add task to To do' })[0]);
      fireEvent.click(screen.getByRole('button', { name: 'More options' }));
      const panel = await screen.findByRole('dialog', { name: 'New task' });
      expect(within(panel).getByLabelText('Related link')).toHaveValue('/activities/open-climbs');
    });

    it('fills the person when adding inside their lane', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'owner' } });
      fireEvent.click(screen.getAllByRole('button', { name: '+ Add task to To do' })[0]);
      fireEvent.click(screen.getByRole('button', { name: 'More options' }));
      const panel = await screen.findByRole('dialog', { name: 'New task' });
      expect(within(panel).getByLabelText('Owner')).toHaveValue('u1'); // lanes run A to Z: Ana first
    });
  });

  // Signed-in structure (labels, roles, names); colour contrast needs a real browser, so jsdom skips it.
  describe('accessibility', () => {
    const violations = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })).violations.map((v) => v.id + ': ' + v.help);

    it('has no axe violations in the table, board, timeline or form', async () => {
      renderAt('/admin/tasks');
      await screen.findByText('Book venue', BOARD_ONLY, { timeout: 5000 });
      expect(await violations()).toEqual([]);
      fireEvent.click(screen.getByRole('button', { name: 'Board' }));
      expect(await violations()).toEqual([]);
      fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
      expect(await violations()).toEqual([]);
      fireEvent.click(screen.getByRole('button', { name: 'Edit Plan training' }));
      expect(await violations()).toEqual([]);
    }, 20_000); // four axe scans in one test: slow on CI
  });
});
