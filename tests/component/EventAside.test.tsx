import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EventAside from '../../src/frontend/components/EventAside';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { useClimb } from '../../src/frontend/services/useClimb';

vi.mock('../../src/frontend/services/useClimb', () => ({ useClimb: vi.fn() }));

const event = { start: '2026-12-06', title: 'Session', kind: 'Training', course: 'bmcm', trainingRecordId: 'batch-1' };
const who = { uid: null, admin: false, member: false, editor: false };
const show = () => render(<MemoryRouter><EventAside event={event} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);

it('links to an available training record, including a cancelled record', () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'cancelled', type: 'training' }, new Date()));
  show();
  expect(screen.getByRole('link', { name: 'Training record' })).toHaveAttribute('href', '/climbs/batch-1');
});

it('does not link to a draft or missing training record', () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'draft', type: 'training' }, new Date()));
  show();
  expect(screen.queryByRole('link', { name: 'Training record' })).not.toBeInTheDocument();
});

it('splits the officers of a training hike into climb and training officers, like an open climb', () => {
  vi.mocked(useClimb).mockReturnValue(null);
  const officers = JSON.stringify([{ role: 'Team Leader', name: 'Ana Cruz', uid: 'u1' }, { role: 'Training officer', name: 'Ben Lim', uid: 'u2' }]);
  render(<MemoryRouter><EventAside event={{ ...event, hike: true, officers }} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);
  const climb = screen.getByRole('region', { name: 'Climb officers' });
  const training = screen.getByRole('region', { name: 'Training officers' });
  expect(climb).toHaveTextContent('Ana Cruz');
  expect(climb).not.toHaveTextContent('Ben Lim');
  expect(training).toHaveTextContent('Ben Lim');
});

it('lists every officer of a session that is not a hike as a training officer', () => {
  vi.mocked(useClimb).mockReturnValue(null);
  const officers = JSON.stringify([{ role: 'Team Leader', name: 'Ana Cruz', uid: 'u1' }]);
  render(<MemoryRouter><EventAside event={{ ...event, officers }} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);
  expect(screen.queryByRole('region', { name: 'Climb officers' })).toBeNull();
  expect(screen.getByRole('region', { name: 'Training officers' })).toHaveTextContent('Ana Cruz');
});

it('shows the session fees from its training record and the expenses link to training managers only', () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'open', type: 'training', fees: [{ label: 'Batch fee', amount: '3500' }, { label: 'Wall fee', amount: '250', session: 'Session' }] }, new Date()));
  const { rerender } = show();
  const fees = screen.getByRole('region', { name: 'Fees' });
  expect(fees).toHaveTextContent('Wall fee');
  expect(fees).not.toHaveTextContent('Batch fee');
  expect(screen.queryByRole('link', { name: 'Record session expenses' })).toBeNull();
  rerender(<MemoryRouter><EventAside event={event} course="BMCM" who={{ ...who, trainingManager: true }} onEdit={vi.fn()} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Record session expenses' })).toHaveAttribute('href', '/admin/climbs/batch-1');
});

it('lists the session own fee lines, with optional extras apart, before any training record', () => {
  vi.mocked(useClimb).mockClear().mockReturnValue(undefined);
  const fees = JSON.stringify([{ label: 'Wall fee', amount: '350', optional: false, traineesOnly: true }, { label: 'Harness rental', amount: '150', optional: true }]);
  render(<MemoryRouter><EventAside event={{ ...event, trainingRecordId: undefined, fees }} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);
  const card = screen.getByRole('region', { name: 'Fees' });
  expect(card).toHaveTextContent('Wall fee');
  expect(card).toHaveTextContent('Optional, only if availed');
  expect(card).toHaveTextContent('Trainees only; members joining don’t pay');
  expect(card).not.toHaveTextContent('posted soon');
  expect(useClimb).not.toHaveBeenCalled();
});

it('says fees are coming when the session has no training record yet', () => {
  vi.mocked(useClimb).mockReturnValue(undefined);
  render(<MemoryRouter><EventAside event={{ ...event, trainingRecordId: undefined }} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('Fees will be posted soon.');
});