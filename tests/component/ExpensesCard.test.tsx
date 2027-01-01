import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClimbAside from '../../src/frontend/components/ClimbAside';
import EventAside from '../../src/frontend/components/EventAside';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { useClimb } from '../../src/frontend/services/useClimb';

const svc = vi.hoisted(() => ({ finance: vi.fn(), load: vi.fn(), save: vi.fn(), who: { uid: 'u1', admin: false, member: true, editor: true } }));
vi.mock('../../src/frontend/services/expenses', () => ({ loadExpenses: svc.load, saveExpenses: svc.save }));
vi.mock('../../src/frontend/services/finance', () => ({ loadFinance: svc.finance }));
vi.mock('../../src/frontend/services/useSignedIn', () => ({ useSignedIn: () => svc.who }));
vi.mock('../../src/frontend/services/useClimb', () => ({ useClimb: vi.fn() }));
vi.mock('../../src/frontend/services/trainingSessionFees', () => ({ loadSessionFees: async () => '' }));
vi.mock('../../src/frontend/services/trainingClimbFees', () => ({ loadTrainingFeeItems: async () => [] }));

const outing = { start: '2026-12-06', title: 'Tree planting', kind: 'Outreach', entryId: 'e1' };
const session = { ...outing, title: 'Session 1', kind: 'Training', trainingRecordId: 'batch-1' };
const showEvent = (event: typeof outing) => render(<MemoryRouter><EventAside event={event} course="" who={svc.who} onEdit={vi.fn()} /></MemoryRouter>);
const climb = toClimbDetail({ title: 'Mt. Pulag', status: 'open', type: 'major' }, new Date('2026-11-01T00:00:00Z'))!;
const showClimb = () => render(<MemoryRouter><ClimbAside climb={climb} id="c1" registered={null} /></MemoryRouter>);

describe('Expenses on event pages', () => {
  beforeEach(() => {
    svc.who.editor = true;
    svc.load.mockReset().mockResolvedValue([{ label: 'Van', amount: 5000, budget: 4500 }, { label: 'Permit', amount: 0, budget: 300 }]);
    svc.finance.mockReset().mockResolvedValue({ updatedAt: 1, merch: [], climbs: [
      { climbId: 'c1', expected: 9000, verified: 6000, sessions: [] }, { climbId: 'batch-1', expected: 8000, verified: 1000, sessions: [{ session: 'Session 1', fees: 2000, expenses: 900 }, { session: 'SESSION  1', fees: 500, expenses: 0 }, { session: 'Session 2', fees: 70, expenses: 0 }] },
    ] });
    svc.save.mockReset().mockResolvedValue(undefined);
  });

  it('breaks down a climb for committee members and never loads it for anyone else', async () => {
    svc.who.editor = false;
    const { unmount } = showClimb();
    expect(screen.queryByRole('heading', { name: 'Expenses' })).toBeNull();
    unmount();
    showEvent(outing);
    expect(svc.load).not.toHaveBeenCalled();
    svc.who.editor = true;
    showClimb();
    const table = within(await screen.findByRole('table', { name: 'Expenses' }));
    expect(table.getByRole('row', { name: /Van.*Budget ₱4,500.*₱5,000/ })).toBeInTheDocument();
    expect(table.getByRole('row', { name: /Permit.*Not yet/ })).toBeInTheDocument();
    expect(screen.getByText('Total expenses').parentElement).toHaveTextContent('₱5,000');
    expect(screen.getByText('Total budget').parentElement).toHaveTextContent('₱4,800');
    expect((await screen.findByText('Total fees')).parentElement).toHaveTextContent('₱9,000');
    expect(screen.getByText('Fees collected').parentElement).toHaveTextContent('₱6,000');
    expect(screen.getByRole('button', { name: 'Edit expenses' })).toBeInTheDocument();
    expect(svc.load).toHaveBeenCalledWith('c1', 'climbExpenses');
  });

  it('edits an event in place, and keeps the form open with the reason when saving fails', async () => {
    showEvent(outing);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit expenses' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit expenses' }));
    svc.save.mockRejectedValueOnce(new Error('Offline'));
    fireEvent.click(dialog.getByRole('button', { name: 'Save expenses' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Not saved: Offline');
    fireEvent.click(await dialog.findByRole('button', { name: 'Save expenses' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const lines = [{ label: 'Van', amount: 5000, budget: 4500 }, { label: 'Permit', amount: 0, budget: 300 }];
    expect(svc.save).toHaveBeenLastCalledWith('e1', lines, lines, 'eventExpenses');
  });

  it('shows a linked session its own tagged lines, plus lines entered before it was linked', async () => {
    vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'open', type: 'training' }, new Date()));
    svc.load.mockImplementation(async (_id: string, store: string) => (store === 'climbExpenses'
      ? [{ label: 'Venue', amount: 900, session: 'session 1' }, { label: 'Shirts', amount: 700 }] : [{ label: 'Snacks', amount: 100 }]));
    showEvent(session);
    const card = within(await screen.findByRole('region', { name: 'Expenses', description: undefined }));
    expect(await card.findByText('Venue')).toBeInTheDocument();
    expect(card.queryByText('Shirts')).toBeNull();
    expect((await card.findByText('Total fees')).parentElement).toHaveTextContent('₱2,500'); // this session only
    expect(await screen.findByRole('heading', { name: 'Other expenses' })).toBeInTheDocument();
    expect(screen.getByText('Snacks')).toBeInTheDocument();
  });

  it('edits a climb in place with a note, and updates every copy on screen', async () => {
    svc.load.mockResolvedValue([]);
    showClimb();
    showClimb();
    const [add] = await screen.findAllByRole('button', { name: 'Add expenses' });
    fireEvent.click(add);
    const dialog = within(screen.getByRole('dialog', { name: 'Edit expenses' }));
    if (!dialog.queryByLabelText(/^Cost/)) fireEvent.click(dialog.getByRole('button', { name: /Add/ }));
    fireEvent.change(dialog.getByLabelText(/^Cost/), { target: { value: 'Manuals' } });
    fireEvent.change(dialog.getByLabelText(/^Spent/), { target: { value: '3000' } });
    fireEvent.change(dialog.getByLabelText(/^Note/), { target: { value: '10 pcs' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save expenses' }));
    await vi.waitFor(() => expect(screen.getAllByRole('row', { name: /Manuals.*10 pcs.*₱3,000/ })).toHaveLength(2));
    expect(svc.save).toHaveBeenCalledWith('c1', [{ label: 'Manuals', amount: 3000, note: '10 pcs' }], [], 'climbExpenses');
  });

  it('keeps the expenses when fee totals fail to load', async () => {
    svc.finance.mockRejectedValue(new Error('Offline'));
    showClimb();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load fee totals: Offline');
    expect(screen.getByText('Van')).toBeInTheDocument();
  });

  it('says why loading failed and retries', async () => {
    svc.load.mockRejectedValueOnce(new Error('Offline'));
    showEvent(outing);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load expenses: Offline');
    fireEvent.click(screen.getByRole('button', { name: 'Retry expenses' }));
    expect(await screen.findByText('Van')).toBeInTheDocument();
  });
});
