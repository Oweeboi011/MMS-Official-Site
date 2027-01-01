import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CollectionEditor from '../../src/frontend/components/CollectionEditor';
import { siteCollections } from '../../src/frontend/data/siteSchemas';
import { gearSpec } from '../../src/frontend/data/gear';
import { climbsSpec, climbsSpecFor } from '../../src/frontend/data/climbSchema';
import { uploadMyPoster } from '../../src/frontend/services/uploads';
import { loadEditableRow, removeRow } from '../../src/frontend/services/siteData';

const saved = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../../src/frontend/services/siteData', () => ({
  MAX_ROWS: 100,
  listRows: async (spec: { id: string }) => ({
    climbs: [{ id: 't1', data: { title: 'Training batch', type: 'training' } }],
    gear: [{ id: 'g1', data: { name: 'Tent 4p', total: 3, photo: 'https://example.com/tent.webp' } }, { id: 'g2', data: { name: 'Rope', total: 1 } }],
    faqs: [{ id: 'f1', data: { q: 'What is BMCM?', a: 'Basic course.', order: 1 } }],
  })[spec.id],
  loadEditableRow: vi.fn(),
  saveRow: async (...args: unknown[]) => { saved.calls.push(args); return 'f1'; },
  removeRow: vi.fn(async () => {}),
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  loadProperEntries: async () => [{ id: 'proper', title: 'BMC Proper', data: { kind: 'training', course: 'bmcm', bmcProper: '1', rosterId: 'r', date: '2027-01-16' } }],
}));
vi.mock('../../src/frontend/services/uploads', () => ({ uploadMyPoster: vi.fn(async () => '') }));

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

  it('asks before deleting, keeps the reason in the dialog when it fails, then deletes', async () => {
    vi.mocked(removeRow).mockRejectedValueOnce(new Error('Offline'));
    render(<MemoryRouter><CollectionEditor spec={faqs} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'What is BMCM?' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'What is BMCM?' })).getByRole('button', { name: 'Delete' }));
    const ask = within(screen.getByRole('dialog', { name: 'Delete What is BMCM??' }));
    expect(removeRow).not.toHaveBeenCalled();
    fireEvent.click(ask.getByRole('button', { name: 'Delete for good' }));
    expect(await ask.findByRole('alert')).toHaveTextContent('Offline');
    fireEvent.click(ask.getByRole('button', { name: 'Delete for good' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(removeRow).toHaveBeenCalledTimes(2);
  });

  it('opens New in a modal too', async () => {
    render(<MemoryRouter><CollectionEditor spec={faqs} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'New' }));
    expect(screen.getByRole('dialog', { name: 'New FAQ' })).toBeInTheDocument();
  });

  it('shows gear photos in the list, hides broken ones, and edits the photo in the form', async () => {
    const { container } = render(<MemoryRouter><CollectionEditor spec={gearSpec} /></MemoryRouter>);
    const tent = await screen.findByRole('button', { name: 'Tent 4p' });
    const photos = container.querySelectorAll('img.row-photo');
    expect(photos).toHaveLength(1);
    expect(photos[0]).toHaveAttribute('src', 'https://example.com/tent.webp');
    fireEvent.error(photos[0]);
    expect(photos[0]).not.toBeInTheDocument();
    fireEvent.click(tent);
    const dialog = within(screen.getByRole('dialog', { name: 'Tent 4p' }));
    expect(dialog.getByRole('img', { name: 'Photo preview' })).toBeInTheDocument();
    expect(dialog.getByText('Replace photo')).toBeInTheDocument();
  });

  it('reloads the list without losing what is typed in an open form', async () => {
    const { rerender } = render(<MemoryRouter><CollectionEditor spec={gearSpec} version={0} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Rope' }));
    fireEvent.change(screen.getByLabelText(/Total owned/), { target: { value: '9' } });
    await act(async () => rerender(<MemoryRouter><CollectionEditor spec={gearSpec} version={1} /></MemoryRouter>));
    expect(screen.getByLabelText(/Total owned/)).toHaveValue(9);
  });

  const startUpload = async () => {
    let finish: (url: string) => void = () => {};
    vi.mocked(uploadMyPoster).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    const { container } = render(<MemoryRouter><CollectionEditor spec={gearSpec} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Tent 4p' }));
    fireEvent.change(container.ownerDocument.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'tent.png', { type: 'image/png' })] } });
    return async () => act(async () => finish('https://example.com/new.webp'));
  };

  it('keeps what is typed during a photo upload, and Save waits for it', async () => {
    const finish = await startUpload();
    const dialog = within(screen.getByRole('dialog', { name: 'Tent 4p' }));
    fireEvent.change(dialog.getByLabelText(/Total owned/), { target: { value: '7' } });
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
    await finish();
    expect(dialog.getByLabelText(/Total owned/)).toHaveValue(7);
    expect(dialog.getByRole('img', { name: 'Photo preview' })).toHaveAttribute('src', 'https://example.com/new.webp');
    expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('drops a photo that finishes after another item is opened', async () => {
    const finish = await startUpload();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rope' }));
    await finish();
    const dialog = within(screen.getByRole('dialog', { name: 'Rope' }));
    expect(dialog.getByLabelText(/^Gear/)).toHaveValue('Rope');
    expect(dialog.queryByRole('img')).not.toBeInTheDocument();
  });

  it('sets a later course to require a BMC Proper session', async () => {
    vi.mocked(loadEditableRow).mockResolvedValueOnce({ title: 'Training batch', type: 'training', location: 'Manila', status: 'draft', startDate: '2027-01-03', fees: [] });
    render(<MemoryRouter><CollectionEditor spec={climbsSpec} /></MemoryRouter>);
    fireEvent.click(within(await screen.findByRole('row', { name: /Training batch/ })).getByRole('button'));
    const dialog = within(screen.getByRole('dialog', { name: 'Training batch' }));
    fireEvent.click(await dialog.findByRole('button', { name: /Training \(BMCM\)/ }));
    fireEvent.change(dialog.getByLabelText('Who can register'), { target: { value: 'later' } });
    await dialog.findByRole('option', { name: 'BMC Proper (Jan 16, 2027)' });
    fireEvent.change(dialog.getByLabelText(/BMC Proper session they must/), { target: { value: 'proper' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(saved.calls.at(-1)?.[2]).toMatchObject({ 'trainingIntake.course': 'later', 'trainingIntake.bmcProperEntryId': 'proper' }));
    expect(saved.calls.at(-1)?.[3]).toEqual([]);
  });

  it('shows a contributor who can register without letting them change it, and warns when the session is gone', async () => {
    vi.mocked(loadEditableRow).mockResolvedValueOnce({ title: 'Training batch', type: 'training', fees: [], trainingIntake: { course: 'later', bmcProperEntryId: 'gone' } });
    render(<MemoryRouter><CollectionEditor spec={climbsSpecFor(false)} /></MemoryRouter>);
    fireEvent.click(within(await screen.findByRole('row', { name: /Training batch/ })).getByRole('button'));
    const dialog = within(screen.getByRole('dialog', { name: 'Training batch' }));
    fireEvent.click(await dialog.findByRole('button', { name: /Training \(BMCM\)/ }));
    expect(dialog.getByLabelText('Who can register')).toBeDisabled();
    expect(await dialog.findByText(/nobody can register until you pick another/)).toBeInTheDocument();
    expect(dialog.getByLabelText(/BMC Proper session they must/)).toBeDisabled();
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
    await waitFor(() => expect(saved.calls.at(-1)).toEqual([climbsSpec, 't1', expect.anything(), ['trainingIntake.course', 'trainingIntake.bmcProperEntryId'], []]));
  });
});
