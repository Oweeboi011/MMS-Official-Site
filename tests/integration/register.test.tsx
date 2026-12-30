import { fireEvent, screen } from '@testing-library/react';
import { feeItemsFromDoc } from '../../src/frontend/data/feeModel';
import { loadTrainingFeeItems } from '../../src/frontend/services/trainingClimbFees';
import { renderAt } from '../helpers';

const reg = vi.hoisted(() => ({ calls: [] as unknown[][], already: false, checkFails: false, saved: {} as Record<string, unknown>, type: 'minor', membership: undefined as { accountType: string } | undefined, writesEnabled: true }));
vi.mock('../../src/frontend/services/trainingClimbFees', () => ({ loadTrainingFeeItems: vi.fn() }));
vi.mock('../../src/frontend/services/memberDetails', () => ({ savedForRegistration: async () => reg.saved }));
vi.mock('../../src/frontend/services/firebaseEnv', async (original) => ({
  ...(await original<object>()),
  registrationEnabled: true,
  get writesEnabled() { return reg.writesEnabled; },
}));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'ana@x.com', role: 'member', membership: reg.membership } }) }));
vi.mock('../../src/frontend/services/registrations', () => ({
  hasRegistered: async () => {
    if (reg.checkFails) throw new Error('Unavailable');
    return reg.already;
  },
  register: async (...args: unknown[]) => { reg.calls.push(args); return 'r1'; },
  myRegistration: async (id: string) => (await import('../../src/frontend/data/myClimbs')).toMyClimb(id, { climbId: 'c1', status: 'pending', feeBreakdown: [{ label: 'Guide', amount: '500', selected: true }] }),
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  loadClimbAddresses: async () => null,
  climbLoader: async () => ({ id: 'c1', title: 'Mt. Pulag', status: 'open', type: reg.type, location: 'Benguet', startDate: new Date(Date.now() + 864e6),
    fees: [{ label: 'Guide Fee', amount: '1500' }, { label: 'Guest Fee', amount: '450', optional: true, isGuestFee: true }] }),
  climbsLoader: () => async () => null, announcementsLoader: () => async () => null, loadSettings: async () => null,
  loadSurveys: async () => null, loadOfficers: async () => null, loadCurrentOfficers: async () => null,
}));

const type = (id: string, value: string) => fireEvent.change(document.getElementById(id)!, { target: { value } });

describe('climb registration (switch on)', () => {
  beforeEach(() => { reg.calls = []; reg.already = false; reg.checkFails = false; reg.saved = {}; reg.type = 'minor'; reg.membership = undefined; reg.writesEnabled = true; });

  it('blocks registration and Notify me in a read-only preview and links to the official site', async () => {
    reg.writesEnabled = false;
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/This preview is read-only/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'official MMS site' })).toHaveAttribute('href', 'https://www.metropolitanms.org/climbs/c1/register');
    expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Notify me/ })).not.toBeInTheDocument();
    expect(reg.calls).toHaveLength(0);
  });

  it('blocks an incomplete form, then registers a guest with the guest fee', async () => {
    renderAt('/climbs/c1/register');
    fireEvent.click(await screen.findByRole('button', { name: 'Register' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Please fix 8 item/);
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,950');
    expect(screen.getByLabelText('MMS member')).toBeDisabled();
    expect(screen.getByText(/ask an admin to mark your account as an MMS member/i)).toBeInTheDocument();
    type('reg-fullName', 'Ana Cruz');
    type('reg-mobile', '0917');
    type('reg-ecName', 'Ben');
    type('reg-ecMobile', '0918');
    type('reg-ecRelationship', 'Brother');
    type('reg-sig', 'Ana Cruz');
    fireEvent.click(screen.getByLabelText(/voluntarily agree/));
    fireEvent.click(screen.getByLabelText(/agree to the Privacy Notice/));
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(await screen.findByRole('heading', { name: 'You’re registered.' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Pay now to hold your slot' })).toBeInTheDocument();
    expect(reg.calls).toHaveLength(1);
    const [climb, account, form] = reg.calls[0] as [{ id: string }, { email: string }, { memberType: string; fullName: string }];
    expect(climb.id).toBe('c1');
    expect(account.email).toBe('ana@x.com');
    expect(form).toMatchObject({ memberType: 'joiner', fullName: 'Ana Cruz' });
  });

  it('says so when already registered', async () => {
    reg.already = true;
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/If it was cancelled or rejected, ask an admin about reinstating it/)).toBeInTheDocument();
  });

  it('blocks registration and allows retry when the existing registration check fails', async () => {
    reg.checkFails = true;
    renderAt('/climbs/c1/register');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not check your registrations.');
    expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument();
    reg.checkFails = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry registration check' }));
    expect(await screen.findByRole('button', { name: 'Register' })).toBeInTheDocument();
  });

  it('starts from saved account details', async () => {
    reg.membership = { accountType: 'member' };
    reg.saved = { fullName: 'Ana Cruz', mobile: '0917 111', ecName: 'Ben', ecMobile: '0918 222', ecRelationship: 'Brother', medicalConditions: 'Asthma', experienceLevel: 'experienced', memberType: 'member' };
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/We filled in your saved account details/)).toBeInTheDocument();
    expect(document.getElementById('reg-fullName')).toHaveValue('Ana Cruz');
    expect(document.getElementById('reg-mobile')).toHaveValue('0917 111');
    expect(document.getElementById('reg-ecName')).toHaveValue('Ben');
    expect(document.getElementById('reg-ecRelationship')).toHaveValue('Brother');
    expect(document.getElementById('reg-experience')).toHaveValue('experienced');
    expect(screen.getByLabelText('MMS member')).toBeChecked();
  });

  it('does not apply saved member pricing to an unverified account', async () => {
    reg.saved = { fullName: 'Ana Cruz', memberType: 'member' };
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/We filled in your saved account details/)).toBeInTheDocument();
    expect(screen.getByLabelText('MMS member')).toBeDisabled();
    expect(screen.getByLabelText(/Guest \(not an MMS member\)/)).toBeChecked();
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,950');
  });

  it('lets a verified MMS member select the member rate', async () => {
    reg.membership = { accountType: 'member' };
    renderAt('/climbs/c1/register');
    await screen.findByRole('button', { name: 'Register' });
    fireEvent.click(screen.getByLabelText('MMS member'));
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,500');
  });

  it('training climb: turns away accounts not marked MMS member', async () => {
    reg.type = 'training';
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/Online Training registration requires an MMS member account/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument();
    expect(loadTrainingFeeItems).not.toHaveBeenCalled();
  });

  it('training climb: an eligible trainee sees the private trainee rate with no guest choice', async () => {
    reg.type = 'training';
    reg.membership = { accountType: 'member' };
    vi.mocked(loadTrainingFeeItems).mockResolvedValueOnce(feeItemsFromDoc([
      { label: 'Training venue', amount: '1500' },
      { label: 'Course materials', amount: '325', traineesOnly: true },
    ]));
    renderAt('/climbs/c1/register');
    await screen.findByRole('button', { name: 'Register' });
    expect(screen.queryByLabelText(/Guest \(not an MMS member\)/)).not.toBeInTheDocument();
    expect(screen.getByText('Course materials')).toBeInTheDocument();
    expect(screen.queryByText('Guide Fee')).not.toBeInTheDocument();
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,825');
  });

  it('training climb: a denied price read does not offer registration against a legacy quote', async () => {
    reg.type = 'training';
    reg.membership = { accountType: 'member' };
    vi.mocked(loadTrainingFeeItems).mockRejectedValueOnce(Object.assign(new Error('Permission denied'), { code: 'permission-denied' }));
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/Contact TCom if you should have access/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument();
    expect(screen.queryByText('Guide Fee')).not.toBeInTheDocument();
  });
});
