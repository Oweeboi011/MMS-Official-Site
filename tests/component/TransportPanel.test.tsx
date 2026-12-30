import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import TransportPanel from '../../src/frontend/components/admin/TransportPanel';
import TravelCard from '../../src/frontend/components/myclimbs/TravelCard';
import { toAdminReg } from '../../src/frontend/data/adminRegistrations';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { vansOf } from '../../src/frontend/data/climbPrivate';
import { feeItemsFromDoc } from '../../src/frontend/data/feeModel';

const svc = vi.hoisted(() => ({ setTravel: vi.fn(async () => undefined), setVan: vi.fn(async () => undefined), setPickupPoint: vi.fn(), saveVans: vi.fn(async (_id: string, v: unknown) => v), raw: vi.fn(), priv: vi.fn(), mine: vi.fn(async () => undefined) }));
vi.mock('../../src/frontend/services/adminRegistrations', () => ({ setTravel: svc.setTravel, setVan: svc.setVan, setPickupPoint: svc.setPickupPoint }));
vi.mock('../../src/frontend/services/climbPrivate', () => ({ loadClimbPrivateRaw: svc.raw, saveVans: svc.saveVans, loadClimbPrivate: svc.priv }));
vi.mock('../../src/frontend/services/registrations', () => ({ setMyTravel: svc.mine }));

const fees = feeItemsFromDoc([{ label: 'Transportation Fee', amount: '1000', optional: true }]);
const taken = [{ label: 'Transportation Fee', amount: '1000', optional: true, selected: true }];
const reg = (id: string, data: object) => toAdminReg(id, { name: id, climbId: 'c1', status: 'confirmed', memberType: 'member', ...data }, { fees, startIso: '', groups: {}, training: true });
const run = async (job: () => Promise<void>) => { await job(); return true; };
const vans = [{ id: 'v1', name: 'Van 1', driver: 'Mang Ben', seats: '12', pickup: 'Cubao', time: '4:00 AM' }];

it('shows officers who rides, who drives and who has not answered, and lets them set it', async () => {
  svc.raw.mockResolvedValue({ vans });
  render(<TransportPanel climbId="c1" regs={[reg('Ana', { feeBreakdown: taken, vanId: 'v1' }), reg('Ben', { travel: 'own', seatsOffered: 2 }), reg('Cy', {})]} run={run} busy={false} />);
  const list = await screen.findByRole('table', { name: 'Vans' });
  expect(within(list).getByRole('row', { name: /Van 1/ })).toHaveTextContent('Mang BenCubao · 4:00 AM1 of 12Ana');
  expect(screen.getByRole('status')).toHaveTextContent('MMS van: 1 · Own transport: 1 (2 seats to share) · Not sure yet: 0 · No answer yet: 1');
  fireEvent.change(screen.getByLabelText('How Cy gets there'), { target: { value: 'own' } });
  expect(svc.setTravel).toHaveBeenCalledWith(expect.objectContaining({ id: 'Cy' }), expect.objectContaining({ ride: 'own' }));
  fireEvent.change(screen.getByLabelText('Van for Ana'), { target: { value: '' } });
  expect(svc.setVan).toHaveBeenCalledWith(expect.objectContaining({ id: 'Ana' }), '');
  fireEvent.click(screen.getByRole('button', { name: 'Save vans' }));
  await waitFor(() => expect(svc.saveVans).toHaveBeenCalledWith('c1', [expect.objectContaining({ id: 'v1', name: 'Van 1' })])); // riders keep their van
});

it('does not offer a choice when everyone pays for the van', async () => {
  svc.raw.mockResolvedValue({});
  const paid = [{ label: 'Transport', amount: '500', optional: false, selected: true }];
  const everyone = toAdminReg('Ana', { name: 'Ana', status: 'confirmed', feeBreakdown: paid }, { fees: feeItemsFromDoc([{ label: 'Transport', amount: '500' }]), startIso: '', groups: {} });
  render(<TransportPanel climbId="c1" regs={[everyone]} run={run} busy={false} />);
  expect(await screen.findByText('MMS van (everyone pays for it)')).toBeInTheDocument();
  expect(screen.queryByLabelText('How Ana gets there')).toBeNull();
});

it('never offers an empty van list after a failed load', async () => {
  svc.raw.mockRejectedValue(new Error('offline'));
  render(<TransportPanel climbId="c1" regs={[reg('Ana', {})]} run={run} busy={false} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the vans');
  expect(screen.queryByText('Add or edit vans')).toBeNull();
});

describe('My climbs: getting there', () => {
  const climb = toClimbDetail({ title: 'BMCM', status: 'open', type: 'training', startDate: new Date(Date.now() + 864e6) }, new Date())!;
  const card = (data: object) => render(<TravelCard row={{ ...reg('Ana', data), trainingFees: fees }} climb={climb} onDone={vi.fn()} />);

  it('asks until answered and saves the choice with seats to share', async () => {
    card({});
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Own transport'));
    fireEvent.change(screen.getByLabelText('Seats you can share'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(svc.mine).toHaveBeenCalledWith(expect.objectContaining({ id: 'Ana' }), fees, { ride: 'own', fee: '', seats: 3 }));
  });

  it('shows the rider their van, and locks the answer once a payment is sent', async () => {
    svc.priv.mockResolvedValue({ vans: vansOf(vans) });
    card({ feeBreakdown: taken, vanId: 'v1', payments: [{ amount: 1000, status: 'submitted' }] });
    expect(await screen.findByText('Van 1')).toBeInTheDocument();
    expect(screen.getByText(/Driver: Mang Ben · Pickup: Cubao · 4:00 AM/)).toBeInTheDocument();
    expect(screen.getByText(/ask an officer to change this/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
