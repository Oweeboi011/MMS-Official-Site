import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

const saved: unknown[] = [];
const cards: string[][] = [];
const who = vi.hoisted(() => ({ groups: [] as string[] }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true, groups: who.groups } }) }));
vi.mock('../../src/frontend/services/publicData', async (orig) => ({
  ...(await orig<typeof import('../../src/frontend/services/publicData')>()),
  loadCurrentOfficers: async () => [{ id: 'o1', name: 'Ana Reyes', role: 'President' }],
}));
vi.mock('../../src/frontend/services/memberDetails', () => ({
  myDetails: async () => ({ fullName: '', nickname: '', mobile: '0917', dateOfBirth: '', address: '', experienceLevel: 'beginner', medicalConditions: '', ecName: '', ecMobile: '', ecRelationship: '', batch: '', tribe: '' }),
  saveMyDetails: async (uid: string, d: unknown) => { saved.push([uid, d]); },
}));

vi.mock('../../src/frontend/services/profilePhoto', () => ({
  myPhotoUrl: async () => '', savePhoto: async () => '', removePhoto: async () => undefined,
  myLeadershipCard: async () => '', setLeadershipCard: async (uid: string, id: string) => { cards.push([uid, id]); },
}));

describe('my details', () => {
  it('loads saved details, nudges for an emergency contact, and saves batch and tribe', async () => {
    renderAt('/account/details');
    expect(await screen.findByDisplayValue('0917', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/Add an emergency contact/)).toBeInTheDocument();
    expect(screen.getByLabelText('Add photo')).toBeInTheDocument();
    expect(screen.getByText('a@x.com')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ana Reyes' } });
    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Annie' } });
    fireEvent.change(screen.getByLabelText('BMC batch'), { target: { value: 'Pulag 1995' } });
    fireEvent.change(screen.getByLabelText('Sportsfest tribe'), { target: { value: 'mangyan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(saved[0]).toMatchObject(['u1', { fullName: 'Ana Reyes', nickname: 'Annie', batch: 'Pulag 1995', tribe: 'mangyan', mobile: '0917' }]);
  });

  it('lets an officer show their photo on their own Leadership card, and nobody else', async () => {
    renderAt('/account/details');
    await screen.findByDisplayValue('0917', {}, { timeout: 5000 });
    expect(screen.queryByLabelText(/Leadership page/)).not.toBeInTheDocument();
    who.groups = ['execom'];
    renderAt('/account/details');
    fireEvent.change(await screen.findByLabelText('Show my photo on the public Leadership page', {}, { timeout: 5000 }), { target: { value: 'o1' } });
    expect(await screen.findByText(/shows on the Leadership page/)).toBeInTheDocument();
    expect(cards).toEqual([['u1', 'o1']]);
    who.groups = [];
  });
});
