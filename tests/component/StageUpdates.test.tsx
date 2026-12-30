import { fireEvent, render, screen, within } from '@testing-library/react';
import StageUpdates from '../../src/frontend/components/admin/StageUpdates';
import type { TraineeRow } from '../../src/frontend/data/traineeTracker';
import { loadUser, setMembership } from '../../src/frontend/services/users';

vi.mock('../../src/frontend/services/users', () => ({ loadUser: vi.fn(), setMembership: vi.fn(async () => {}) }));
const rows = [{ key: 'u1', uid: 'u1', name: 'Ana', ready: true }, { key: 'n-ben', uid: '', name: 'Ben', ready: true }] as TraineeRow[];
const trainee = { accountType: 'member', stage: 'trainee', memberSince: 2026, memberNo: '' };
beforeEach(() => { vi.mocked(loadUser).mockReset().mockResolvedValue({ uid: 'u1', membership: trainee } as never); });

it('lets an admin confirm a stage change, then drops it from the list', async () => {
  render(<StageUpdates admin rows={rows} year="2026" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Update Ana' }));
  expect(setMembership).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, update' }));
  expect(await screen.findByText('No updates to suggest for this batch.')).toBeInTheDocument();
  expect(setMembership).toHaveBeenCalledWith('u1', { ...trainee, stage: 'probationary' }, 'Ana');
});

it('stops when another admin changed the account meanwhile', async () => {
  vi.mocked(setMembership).mockClear();
  render(<StageUpdates admin rows={rows} year="2026" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Update Ana' }));
  vi.mocked(loadUser).mockResolvedValue({ uid: 'u1', membership: { ...trainee, stage: 'full', memberNo: '26-000400' } } as never);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, update' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('This account changed since the page opened');
  expect(setMembership).not.toHaveBeenCalled();
});

it('loads nothing for other officers, and says when it could not check', async () => {
  const { rerender } = render(<StageUpdates admin={false} rows={rows} year="2026" />);
  expect(loadUser).not.toHaveBeenCalled();
  vi.mocked(loadUser).mockRejectedValue(new Error('Offline'));
  rerender(<StageUpdates admin rows={rows} year="2026" />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t check the membership stages');
});
