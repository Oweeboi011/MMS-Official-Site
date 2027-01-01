import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../helpers';

const calls = vi.hoisted(() => ({ saved: [] as unknown[], reviewed: [] as string[], failure: undefined as Error | undefined }));
const who = vi.hoisted(() => ({ account: { uid: 'u1', email: 'tcom@x.com', role: 'member', emailVerified: true, groups: ['tcom'] as string[] } }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: who.account }) }));
vi.mock('../../src/frontend/services/contentEntries', () => ({
  loadEntries: async () => [
    { id: 'e1', page: 'calendar', title: 'Pulag climb', data: { date: '2026-12-05' }, status: 'pending', submittedBy: 'u1', submittedByName: 'Ana', reviewedBy: '', note: '', updatedAt: 2 },
    { id: 'e2', page: 'trails', title: 'Batulao', data: {}, status: 'published', submittedBy: 'u9', submittedByName: 'Ben', reviewedBy: '', note: '', updatedAt: 1 },
  ],
  saveEntry: async (_a: unknown, input: unknown) => {
    if (calls.failure) throw calls.failure;
    calls.saved.push(input);
  },
  reviewEntry: async (_a: unknown, e: { id: string }, status: string, reviewer: boolean, why?: string) => { calls.reviewed.push([e.id, status, reviewer, why].filter((v) => v !== undefined).join(':')); },
  removeEntry: async (e: { id: string }) => { calls.reviewed.push(`${e.id}:deleted`); },
  ENTRY_LIMIT: 300,
}));

// Not the row's own Publish in the list below the form.
const publishForm = () => fireEvent.click(within(screen.getByLabelText('Title *').closest('form')!).getByRole('button', { name: 'Publish' }));

describe('page content', () => {
  afterEach(() => { calls.failure = undefined; });

  it('lets a TCom officer publish an entry for a page they own', async () => {
    who.account = { ...who.account, groups: ['tcom'] };
    renderAt('/content');
    fireEvent.click(await screen.findByRole('button', { name: 'New entry' }, { timeout: 5000 }));
    expect(screen.queryByRole('option', { name: 'Membership' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Pulag climb' } });
    publishForm();
    expect(await screen.findByText('Date is required.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Date *'), { target: { value: '2026-12-05' } });
    publishForm();
    await vi.waitFor(() => expect(calls.saved).toEqual([{ id: undefined, page: 'calendar', title: 'Pulag climb', data: { date: '2026-12-05' }, status: 'published' }]));
  });

  it('shows the review queue to ExeCom and lets them publish', async () => {
    calls.reviewed = [];
    who.account = { ...who.account, uid: 'x1', groups: ['execom'] };
    renderAt('/content');
    expect(await screen.findByText('1 waiting for review.', {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await vi.waitFor(() => expect(calls.reviewed).toEqual(['e1:published:true']));
  });

  it('asks in a dialog before rejecting (with the reason) or deleting an entry', async () => {
    calls.reviewed = [];
    who.account = { ...who.account, uid: 'x1', role: 'admin', groups: ['execom'] };
    renderAt('/content');
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }, { timeout: 5000 }));
    const reject = within(screen.getByRole('dialog', { name: 'Reject Pulag climb?' }));
    fireEvent.change(reject.getByLabelText(/Why is it rejected/), { target: { value: 'Wrong date' } });
    fireEvent.click(reject.getByRole('button', { name: 'Reject entry' }));
    await vi.waitFor(() => expect(calls.reviewed).toEqual(['e1:rejected:true:Wrong date']));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await vi.waitFor(() => expect(screen.getAllByRole('button', { name: 'Delete' })[0]).toBeEnabled());
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(calls.reviewed).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Delete entry' }));
    await vi.waitFor(() => expect(calls.reviewed).toHaveLength(2));
    expect(calls.reviewed[1]).toMatch(/:deleted$/);
    who.account = { ...who.account, role: 'member' };
  });

  it('shows why a calendar entry could not be saved and keeps the form open', async () => {
    calls.failure = new Error('Ask an admin to check your access and deployed rules.');
    who.account = { ...who.account, uid: 'u1', groups: ['tcom'] };
    renderAt('/content');
    fireEvent.click(await screen.findByRole('button', { name: 'New entry' }, { timeout: 5000 }));
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Training' } });
    fireEvent.change(screen.getByLabelText('Date *'), { target: { value: '2026-12-05' } });
    publishForm();
    expect(await screen.findByText('Not saved: Ask an admin to check your access and deployed rules.')).toBeInTheDocument();
    expect(screen.getByLabelText('Title *')).toHaveValue('Training');
  });

  it('lets TCom publish their own entry without acting as a reviewer', async () => {
    calls.reviewed = [];
    who.account = { ...who.account, uid: 'u1', groups: ['tcom'] };
    renderAt('/content');
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }, { timeout: 5000 }));
    await vi.waitFor(() => expect(calls.reviewed).toEqual(['e1:published:false']));
  });

  it('tells a member without rights to ask an admin', async () => {
    who.account = { ...who.account, groups: [] };
    renderAt('/content');
    expect(await screen.findByText(/doesn’t have content rights/, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('lets a reviewer publish the planned calendar events not yet entered', async () => {
    calls.saved = [];
    who.account = { ...who.account, uid: 'x1', groups: ['execom'] };
    renderAt('/content');
    expect(await screen.findByRole('note')).toHaveTextContent('need review');
    fireEvent.click(await screen.findByRole('button', { name: /^Publish the \d+ planned calendar events$/ }, { timeout: 5000 }));
    await screen.findByText('Saved.');
    const saved = calls.saved as { title: string; status: string; page: string }[];
    expect(saved.every((e) => e.status === 'published' && e.page === 'calendar')).toBe(true);
    expect(saved.some((e) => e.title.startsWith('School supply drive'))).toBe(false); // e1 already stands for that day
  });
});
