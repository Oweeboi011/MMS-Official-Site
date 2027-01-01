import { fireEvent, render, screen } from '@testing-library/react';
import GearHistory from '../../src/frontend/components/GearHistory';
import { listGearHistory } from '../../src/frontend/services/gear';

vi.mock('../../src/frontend/services/gear', () => ({ listGearHistory: vi.fn() }));
const open = () => {
  const details = screen.getByText('Borrow history').closest('details')!;
  details.open = true;
  fireEvent(details, new Event('toggle'));
};

it('loads when opened, says what happened, and filters by gear or person', async () => {
  vi.mocked(listGearHistory).mockResolvedValue([
    { id: '1', gear: 'Tent', name: 'Ana', kind: 'returned', qty: 1, due: '', at: 2 },
    { id: '2', gear: 'Rope', name: 'Ben', kind: 'took', qty: 2, due: '2027-01-10', at: 1 },
    { id: '3', gear: 'Radio', name: 'Ben', kind: 'removed', qty: 1, due: '', at: 1 },
    { id: '4', gear: 'Stove', name: 'Cy', kind: 'took', qty: 1, due: 'TBA', at: 1 },
  ]);
  render(<GearHistory />);
  expect(listGearHistory).not.toHaveBeenCalled();
  open();
  expect(await screen.findByText('Returned 1')).toBeInTheDocument();
  expect(screen.getByText('Took 2, due Jan 10, 2027')).toBeInTheDocument();
  expect(screen.getByText('Took 1')).toBeInTheDocument();
  expect(screen.getByText('Had 1 when the item was deleted')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Find gear or a person'), { target: { value: 'ana' } });
  expect(screen.queryByText('Rope')).not.toBeInTheDocument();
});

it('says why it could not load', async () => {
  vi.mocked(listGearHistory).mockRejectedValue(new Error('Offline'));
  render(<GearHistory />);
  open();
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
});
