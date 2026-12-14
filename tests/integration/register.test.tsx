import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

const reg = vi.hoisted(() => ({ calls: [] as unknown[][], already: false, saved: {} as Record<string, unknown>, type: 'minor', membership: undefined as { accountType: string } | undefined }));
vi.mock('../../src/frontend/services/memberDetails', () => ({ savedForRegistration: async () => reg.saved }));
vi.mock('../../src/frontend/services/firebaseEnv', async (original) => ({ ...(await original<object>()), registrationEnabled: true }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'ana@x.com', role: 'member', membership: reg.membership } }) }));
vi.mock('../../src/frontend/services/registrations', () => ({
  hasRegistered: async () => reg.already,
  register: async (...args: unknown[]) => { reg.calls.push(args); return 'r1'; },
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  climbLoader: async () => ({ id: 'c1', title: 'Mt. Pulag', status: 'open', type: reg.type, location: 'Benguet', startDate: new Date(Date.now() + 864e6),
    fees: [{ label: 'Guide Fee', amount: '1500' }, { label: 'Guest Fee', amount: '450', optional: true, isGuestFee: true }] }),
  climbsLoader: () => async () => null, announcementsLoader: () => async () => null, loadSettings: async () => null,
  loadSurveys: async () => null, loadOfficers: async () => null, loadCurrentOfficers: async () => null,
}));

const type = (id: string, value: string) => fireEvent.change(document.getElementById(id)!, { target: { value } });

describe('climb registration (switch on)', () => {
  beforeEach(() => { reg.calls = []; reg.already = false; reg.saved = {}; reg.type = 'minor'; reg.membership = undefined; });

  it('blocks an incomplete form, then registers a guest with the guest fee', async () => {
    renderAt('/climbs/c1/register');
    fireEvent.click(await screen.findByRole('button', { name: 'Register' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Please fix 8 item/);
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,950');
    fireEvent.click(screen.getByLabelText('MMS member'));
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,500');
    fireEvent.click(screen.getByLabelText(/Guest \(not an MMS member\)/));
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
    expect(reg.calls).toHaveLength(1);
    const [climb, account, form] = reg.calls[0] as [{ id: string }, { email: string }, { memberType: string; fullName: string }];
    expect(climb.id).toBe('c1');
    expect(account.email).toBe('ana@x.com');
    expect(form).toMatchObject({ memberType: 'joiner', fullName: 'Ana Cruz' });
  });

  it('says so when already registered', async () => {
    reg.already = true;
    renderAt('/climbs/c1/register');
    expect(await screen.findByText('You’re already registered for this climb.')).toBeInTheDocument();
  });

  it('starts from the details given on the last registration, without overriding typing', async () => {
    reg.saved = { mobile: '0917 111', ecName: 'Ben', ecMobile: '0918 222', ecRelationship: 'Brother', medicalConditions: 'Asthma', experienceLevel: 'experienced', memberType: 'member' };
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/We filled in your details from your last registration/)).toBeInTheDocument();
    expect(document.getElementById('reg-mobile')).toHaveValue('0917 111');
    expect(document.getElementById('reg-ecName')).toHaveValue('Ben');
    expect(document.getElementById('reg-ecRelationship')).toHaveValue('Brother');
    expect(document.getElementById('reg-experience')).toHaveValue('experienced');
    expect(screen.getByLabelText('MMS member')).toBeChecked();
  });

  it('training climb: turns away accounts not marked MMS member', async () => {
    reg.type = 'training';
    renderAt('/climbs/c1/register');
    expect(await screen.findByText(/training climb \(BMCM\) for MMS members only/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument();
  });

  it('training climb: an MMS member registers as a member, with no guest choice', async () => {
    reg.type = 'training';
    reg.membership = { accountType: 'member' };
    renderAt('/climbs/c1/register');
    await screen.findByRole('button', { name: 'Register' });
    expect(screen.queryByLabelText(/Guest \(not an MMS member\)/)).not.toBeInTheDocument();
    expect(document.querySelector('.fee-total')).toHaveTextContent('Total₱1,500'); // guest fee never applies
  });
});
