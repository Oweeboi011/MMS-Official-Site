import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CollectionEditor from '../../src/frontend/components/CollectionEditor';
import { siteCollections } from '../../src/frontend/data/siteSchemas';

const saved = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../../src/frontend/services/siteData', () => ({
  MAX_ROWS: 100,
  listRows: async () => [{ id: 'f1', data: { q: 'What is BMCM?', a: 'Basic course.', order: 1 } }],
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
});
