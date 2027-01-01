import { render, screen } from '@testing-library/react';
import GearIHold from '../../src/frontend/components/GearIHold';
import { loadMyGear } from '../../src/frontend/services/myGear';

vi.mock('../../src/frontend/services/myGear', () => ({ loadMyGear: vi.fn() }));

it('lists the gear with its due date, marking late ones', async () => {
  vi.mocked(loadMyGear).mockResolvedValue([{ gear: 'Tent', qty: 2, due: '2020-01-05' }, { gear: 'Rope', qty: 1, due: '' }]);
  render(<GearIHold />);
  expect(await screen.findByText('Overdue, was due Jan 5, 2020')).toHaveClass('task-overdue');
  expect(screen.getByText('Rope × 1')).toBeInTheDocument();
});

it('says so when there is none, and why it could not load', async () => {
  vi.mocked(loadMyGear).mockResolvedValueOnce([]);
  const { unmount } = render(<GearIHold />);
  expect(await screen.findByText('You have no MMS gear right now.')).toBeInTheDocument();
  unmount();
  vi.mocked(loadMyGear).mockRejectedValueOnce(new Error('Offline'));
  render(<GearIHold />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
});
