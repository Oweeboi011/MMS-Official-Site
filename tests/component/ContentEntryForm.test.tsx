import { fireEvent, render, screen, within } from '@testing-library/react';
import ContentEntryForm from '../../src/frontend/components/admin/ContentEntryForm';
import { listTrainingRecords } from '../../src/frontend/services/siteData';

vi.mock('../../src/frontend/services/siteData', () => ({ listTrainingRecords: vi.fn() }));
beforeEach(() => { vi.mocked(listTrainingRecords).mockResolvedValue([{ id: 'amc-2027', data: { title: 'AMC batch' } }]); });

it('keeps the poster upload visible and blocks navigation and saving until it finishes', async () => {
  let rejectUpload: (error: Error) => void = (error) => { throw error; };
  const upload = () => new Promise<string>((_resolve, reject) => { rejectUpload = reject; });
  render(<div className="modal-body"><ContentEntryForm person={{ role: 'admin', groups: [] }} busy={false} onSave={vi.fn()} onCancel={vi.fn()} onUpload={upload} /></div>);
  const sections = screen.getByRole('navigation', { name: 'Form sections' });
  fireEvent.click(within(sections).getByRole('button', { name: /Details/ }));
  fireEvent.change(screen.getByLabelText('Upload poster'), { target: { files: [new File(['image'], 'poster.png', { type: 'image/png' })] } });
  expect(within(sections).getByRole('button', { name: /Basics/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  rejectUpload(new Error('Upload unavailable'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Upload unavailable');
  expect(within(sections).getByRole('button', { name: /Basics/ })).toBeEnabled();
});

it('lets an editor identify a BMCM training session as BMC Proper', () => {
  const onSave = vi.fn().mockResolvedValue(false);
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Proper', data: { date: '2026-12-06', kind: 'training', course: 'bmcm' } }} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('This session is BMC Proper'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ bmcProper: '1' }) }));
});

it('lets an editor link a session to an existing training record', async () => {
  const onSave = vi.fn().mockResolvedValue(false);
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Session', data: { date: '2026-12-06', kind: 'training', course: 'amc' } }} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={vi.fn()} />);
  await screen.findByRole('option', { name: /AMC batch/ });
  fireEvent.change(screen.getByLabelText('Training record'), { target: { value: 'amc-2027' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ trainingRecordId: 'amc-2027' }) }));
});

it('retains the originally loaded event for concurrent-edit checks', () => {
  const onSave = vi.fn().mockResolvedValue(false);
  const entry = {
    id: 'event', page: 'calendar' as const, title: 'Original', data: { date: '2026-12-06', place: 'Hall' },
    status: 'draft' as const, submittedBy: 'editor', submittedByName: 'Editor', reviewedBy: '', note: '', updatedAt: 0,
  };
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} entry={entry} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Changed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(screen.queryByRole('button', { name: /Save draft|Send for review/ })).not.toBeInTheDocument();
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Changed', status: 'published', original: { title: 'Original', data: entry.data, status: 'draft' },
  }));
});

it('explains when training records cannot be loaded', async () => {
  vi.mocked(listTrainingRecords).mockRejectedValue(new Error('Training records unavailable.'));
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Session', data: { date: '2026-12-06', kind: 'training', course: 'amc' } }} busy={false} onSave={vi.fn()} onCancel={vi.fn()} onUpload={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Training records unavailable.');
  expect(screen.getByLabelText('Training record')).toBeDisabled();
});

it('does not publish when Enter submits the form', () => {
  const onSave = vi.fn().mockResolvedValue(true);
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Session', data: { date: '2026-12-06' } }} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={vi.fn()} />);
  fireEvent.submit(screen.getByLabelText('Title *').closest('form')!);
  expect(onSave).not.toHaveBeenCalled();
});

it('asks for a missing team name, and saves a cleared team as empty', () => {
  const onSave = vi.fn().mockResolvedValue(false);
  const team = JSON.stringify([{ shift: 'Shift A', role: 'Lead medic', uid: '', name: '', note: '' }]);
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Duty', data: { date: '2027-01-08', kind: 'event', team } }} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Team and shifts, row 1, Name is required.');
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Form sections' })).getByRole('button', { name: /Team/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove row 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ team: '' }) }));
});

it('ignores an unfinished team once the event becomes a training', () => {
  const onSave = vi.fn().mockResolvedValue(false);
  const team = JSON.stringify([{ shift: 'Shift 1', role: 'Medic', uid: '', name: '', note: '' }]);
  render(<ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Run', data: { date: '2027-02-06', kind: 'event', team } }} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Team and shifts');
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'training' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(onSave).toHaveBeenCalled();
});

it('uploads event photos, keeps the ones that worked and saves their captions', async () => {
  const onSave = vi.fn().mockResolvedValue(false);
  const upload = vi.fn().mockResolvedValueOnce('https://x.test/map.png').mockRejectedValueOnce(new Error('Too large'));
  render(<div className="modal-body"><ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Duty', data: { date: '2027-01-08', kind: 'event' } }} busy={false} onSave={onSave} onCancel={vi.fn()} onUpload={upload} /></div>);
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Form sections' })).getByRole('button', { name: /Details/ }));
  const png = (name: string) => new File(['x'], name, { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Upload photos'), { target: { files: [png('map.png'), png('big.png')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('1 of 2 uploaded. Failed: big.png');
  fireEvent.change(await screen.findByLabelText('Caption, photo 1'), { target: { value: 'Route map' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  const photos = JSON.stringify([{ url: 'https://x.test/map.png', caption: 'Route map' }]);
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ photos }) }));
});

it('stays locked until the poster and the photos have both finished uploading', async () => {
  const done: Record<string, (url: string) => void> = {};
  const upload = (file: File) => new Promise<string>((resolve) => { done[file.name] = resolve; });
  render(<div className="modal-body"><ContentEntryForm person={{ role: 'admin', groups: [] }} draft={{ page: 'calendar', title: 'Duty', data: { date: '2027-01-08', kind: 'event' } }} busy={false} onSave={vi.fn()} onCancel={vi.fn()} onUpload={upload} /></div>);
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Form sections' })).getByRole('button', { name: /Details/ }));
  const png = (name: string) => new File(['x'], name, { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Upload photos'), { target: { files: [png('map.png')] } });
  fireEvent.change(screen.getByLabelText('Upload poster'), { target: { files: [png('poster.png')] } });
  done['poster.png']('https://x.test/poster.png');
  await screen.findByText(/Poster uploaded/);
  expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  done['map.png']('https://x.test/map.png');
  await screen.findByLabelText('Caption, photo 1');
  expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled();
});
