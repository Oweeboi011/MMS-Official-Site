import { render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import EventAside from '../../src/frontend/components/EventAside';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { loadSessionFees } from '../../src/frontend/services/trainingSessionFees';
import { loadTrainingFeeItems } from '../../src/frontend/services/trainingClimbFees';
import { useClimb } from '../../src/frontend/services/useClimb';
import { feeItemsFromDoc } from '../../src/frontend/data/feeModel';

vi.mock('../../src/frontend/services/useClimb', () => ({ useClimb: vi.fn() }));
const probe = vi.hoisted(() => ({ row: null as unknown }));
vi.mock('../../src/frontend/components/RegistrationProbe', () => ({ default: function Probe({ onFound }: { onFound: (r: unknown) => void }) {
  useEffect(() => onFound(probe.row), [onFound]);
  return null;
} }));
vi.mock('../../src/frontend/services/trainingSessionFees', () => ({ loadSessionFees: vi.fn() }));
vi.mock('../../src/frontend/services/trainingClimbFees', () => ({ loadTrainingFeeItems: vi.fn() }));

const event = { start: '2026-12-06', title: 'Session', kind: 'Training', course: 'bmcm', trainingRecordId: 'batch-1' };
const who = { uid: null, admin: false, member: false, editor: false };
const member = { ...who, uid: 'member', member: true };
const show = () => render(<MemoryRouter><EventAside event={event} course="BMCM" who={who} onEdit={vi.fn()} /></MemoryRouter>);

it('offers registration on the open Training record, or says you are registered', async () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'open', type: 'training' }, new Date()));
  vi.mocked(loadTrainingFeeItems).mockResolvedValue([]);
  const page = (uid: string | null) => <MemoryRouter><EventAside event={event} course="BMCM" who={{ ...member, uid }} onEdit={vi.fn()} /></MemoryRouter>;
  const { unmount } = render(page(null));
  expect(screen.getByRole('link', { name: /Sign in to register/ })).toHaveAttribute('href', '/climbs/batch-1/register');
  unmount();
  const signedIn = render(page('member'));
  expect(screen.getByRole('link', { name: /^Register/ })).toHaveAttribute('href', '/climbs/batch-1/register');
  signedIn.unmount();
  probe.row = { statusLabel: 'Confirmed', paymentLabel: 'Not paid yet' };
  render(page('member'));
  expect(await screen.findByText('You’re registered')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /^Register/ })).not.toBeInTheDocument();
});

it('links to a cancelled Training record for details without directing visitors to pay', () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'cancelled', type: 'training' }, new Date()));
  show();
  expect(screen.queryByRole('link', { name: /register/i })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Training record' })).toHaveAttribute('href', '/climbs/batch-1');
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent(/cancelled.*do not pay/i);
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

it('shows only applicable private batch fees and the expenses link to training managers only', async () => {
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'open', type: 'training' }, new Date()));
  vi.mocked(loadTrainingFeeItems).mockResolvedValue(feeItemsFromDoc([
    { label: 'Batch fee', amount: '3500' }, { label: 'Wall fee', amount: '250', session: 'Session' },
  ]));
  const { rerender } = render(<MemoryRouter><EventAside event={{ ...event, fees: '[{"label":"Calendar estimate","amount":"999"}]' }} course="BMCM" who={member} onEdit={vi.fn()} /></MemoryRouter>);
  const fees = screen.getByRole('region', { name: 'Fees' });
  expect(await screen.findByText('Wall fee')).toBeInTheDocument();
  expect(fees).toHaveTextContent('Calendar estimate');
  expect(fees).toHaveTextContent('Calendar amounts are estimates, not payable fee totals.');
  expect(screen.getByRole('table', { name: 'Required fees' })).not.toHaveTextContent('Calendar estimate');
  expect(fees).toHaveTextContent(/Use the linked Training record for enrollment and payment\. Only fees recorded there are payable/);
  expect(fees).not.toHaveTextContent('Batch fee');
  expect(screen.queryByRole('link', { name: 'Record session expenses' })).toBeNull();
  rerender(<MemoryRouter><EventAside event={event} course="BMCM" who={{ ...member, trainingManager: true }} onEdit={vi.fn()} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Record session expenses' })).toHaveAttribute('href', '/admin/climbs/batch-1');
});

it('lists the session own fee lines, with optional extras apart, before any training record', () => {
  vi.mocked(useClimb).mockClear().mockReturnValue(undefined);
  const fees = JSON.stringify([{ label: 'Wall fee', amount: '350', optional: false, traineesOnly: true }, { label: 'Harness rental', amount: '150', optional: true }, { label: 'Guest fee', amount: '', isGuestFee: true }, { label: 'Guest van', amount: '200', isGuestFee: true, optional: true, note: 'One way' }]);
  render(<MemoryRouter><EventAside event={{ ...event, trainingRecordId: undefined, fees }} course="BMCM" who={member} onEdit={vi.fn()} /></MemoryRouter>);
  const card = screen.getByRole('region', { name: 'Fees' });
  expect(card).toHaveTextContent('Wall fee');
  expect(screen.getByRole('table', { name: 'Estimated fees' })).toHaveTextContent('₱350');
  expect(screen.getByRole('table', { name: 'Estimated optional fees' })).toHaveTextContent('₱150');
  expect(screen.getByRole('table', { name: 'Estimated guest fees' })).toHaveTextContent('TBA');
  expect(screen.getByRole('row', { name: /Guest van/ })).toHaveTextContent('Optional, only if availed · One way');
  expect(screen.getAllByText('Guest van')).toHaveLength(1);
  expect(card).toHaveTextContent('Estimated trainee total₱350');
  expect(card).toHaveTextContent('Members joining, estimated₱0');
  expect(card).toHaveTextContent('Optional, only if availed');
  expect(card).toHaveTextContent('Trainees only; officers and members joining don’t pay');
  expect(card).toHaveTextContent('Calendar amounts are estimates, not payable fee totals.');
  expect(card).toHaveTextContent('Contact TCom to confirm enrollment and payment before paying.');
  expect(useClimb).not.toHaveBeenCalled();
});

it('directs people to TCom when the session has no linked Training record or fee schedule', () => {
  vi.mocked(useClimb).mockReturnValue(undefined);
  render(<MemoryRouter><EventAside event={{ ...event, trainingRecordId: undefined }} course="BMCM" who={member} onEdit={vi.fn()} /></MemoryRouter>);
  const fees = screen.getByRole('region', { name: 'Fees' });
  expect(fees).toHaveTextContent('No linked Training record is available.');
  expect(fees).toHaveTextContent('Contact TCom to confirm enrollment and payment before paying.');
  expect(fees).not.toHaveTextContent('Fees will be posted soon.');
});

it('directs participants to TCom instead of showing fees for a draft or missing Training record', () => {
  vi.mocked(useClimb).mockReturnValue(null);
  vi.mocked(loadTrainingFeeItems).mockClear();
  render(<MemoryRouter><EventAside event={event} course="BMCM" who={member} onEdit={vi.fn()} /></MemoryRouter>);
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('No published linked Training record is available.');
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('Contact TCom to confirm enrollment and payment before paying.');
  expect(loadTrainingFeeItems).not.toHaveBeenCalled();
});

it('does not fetch session fees while signed out and clears them on sign-out', async () => {
  const published = { ...event, entryId: 'session-1', trainingRecordId: undefined, fees: '[{"label":"Calendar estimate","amount":"999"}]' };
  vi.mocked(loadSessionFees).mockClear().mockResolvedValue('[{"label":"Wall fee","amount":"350"}]');
  const aside = (viewer: typeof who | typeof member) => <MemoryRouter><EventAside event={published} course="BMCM" who={viewer} onEdit={vi.fn()} /></MemoryRouter>;
  const { rerender } = render(aside(who));
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('eligible trainees and authorized officers');
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('contact TCom before paying');
  expect(screen.getByRole('region', { name: 'Fees' })).not.toHaveTextContent('Calendar estimate');
  expect(loadSessionFees).not.toHaveBeenCalled();
  rerender(aside(member));
  expect(await screen.findByText(/Wall fee/)).toBeInTheDocument();
  expect(loadSessionFees).toHaveBeenCalledWith('session-1');
  rerender(aside(who));
  expect(screen.queryByText(/Wall fee/)).not.toBeInTheDocument();
});

it('does not replace a denied batch fee read with a public or empty schedule', async () => {
  vi.mocked(loadTrainingFeeItems).mockRejectedValueOnce(Object.assign(new Error('Permission denied'), { code: 'permission-denied' }));
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ type: 'training', fees: [{ label: 'Legacy fee', amount: '3500', session: 'Session' }] }, new Date()));
  render(<MemoryRouter><EventAside event={event} course="BMCM" who={member} onEdit={vi.fn()} /></MemoryRouter>);
  expect(await screen.findByText(/Contact TCom if you should have access/)).toBeInTheDocument();
  expect(screen.queryByText('Legacy fee')).not.toBeInTheDocument();
  expect(screen.queryByText(/No separate fee/)).not.toBeInTheDocument();
});

it('gives a safe payment next step when the published session fee request fails', async () => {
  vi.mocked(loadSessionFees).mockRejectedValueOnce(new Error('Network unavailable'));
  vi.mocked(useClimb).mockReturnValue(toClimbDetail({ status: 'open', type: 'training' }, new Date()));
  vi.mocked(loadTrainingFeeItems).mockResolvedValue(feeItemsFromDoc([{ label: 'Training wall fee', amount: '250', session: 'Session' }]));
  const published = { ...event, entryId: 'session-error', fees: '[{"label":"Calendar estimate","amount":"999"}]' };
  render(<MemoryRouter><EventAside event={published} course="BMCM" who={member} onEdit={vi.fn()} /></MemoryRouter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load session fees: Network unavailable');
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('Do not pay from calendar estimates.');
  expect(screen.getByRole('region', { name: 'Fees' })).not.toHaveTextContent('Calendar estimate');
  expect(screen.getByRole('region', { name: 'Fees' })).toHaveTextContent('Contact TCom to confirm the amount and payment method before paying.');
  expect(await screen.findByText('Training wall fee')).toBeInTheDocument();
});