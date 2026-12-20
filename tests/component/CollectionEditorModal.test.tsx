import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CollectionEditor from '../../src/frontend/components/CollectionEditor';
import { siteCollections } from '../../src/frontend/data/siteSchemas';
import { climbsSpec } from '../../src/frontend/data/climbSchema';
import { loadEditableRow } from '../../src/frontend/services/siteData';

const saved = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../../src/frontend/services/siteData', () => ({
  MAX_ROWS: 100,
  listRows: async (spec: { id: string }) => spec.id === 'climbs' ? [{ id: 't1', data: { title: 'Training batch', type: 'training' } }]
    : [{ id: 'f1', data: { q: 'What is BMCM?', a: 'Basic course.', order: 1 } }],
  loadEditableRow: vi.fn(),
  saveRow: async (...args: unknown[]) => { saved.calls.push(args); return 'f1'; },
  removeRow: async () => {},
}));
vi.mock('../../src/frontend/services/uploads', () => ({ uploadMyPoster: async () => '' }));

const faqs = siteCollections.find((c) => c.id === 'faqs')!;

describe('collection editor', () => {
  it('opens a row in a modal to view and update it, and closes back to the list', async () => {
    render(<MemoryRouter><CollectionEditor spec={faqs} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'What is BMCM?' }));
    const dialog = screen.getByRole('dialog', { name: 'What is BMCM?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(dialog).getByRole('status')).toHaveTextContent('Saved.'));
    expect(saved.calls).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'What is BMCM?' })).toBeInTheDocument();
  });

  it('opens New in a modal too', async () => {
    render(<MemoryRouter><CollectionEditor spec={faqs} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New' }));
    expect(screen.getByRole('dialog', { name: 'FAQs: new' })).toBeInTheDocument();
  });

  it('blocks editing when private Training fees fail to load and allows retry', async () => {
    vi.mocked(loadEditableRow).mockRejectedValueOnce(new Error('Schedule unavailable'))
      .mockResolvedValueOnce({ title: 'Training batch', type: 'training', location: 'Manila', status: 'draft', startDate: '2027-01-03', fees: [] });
    render(<MemoryRouter><CollectionEditor spec={climbsSpec} /></MemoryRouter>);
    fireEvent.click(within(await screen.findByRole('row', { name: /Training batch/ })).getByRole('button'));
    const dialog = within(screen.getByRole('dialog', { name: 'Training batch' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Schedule unavailable');
    expect(dialog.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Retry' }));
    fireEvent.click(await dialog.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saved.calls.at(-1)).toEqual([climbsSpec, 't1', expect.anything(), [], []]));
  });
});
