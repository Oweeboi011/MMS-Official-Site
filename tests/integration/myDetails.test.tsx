import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from '../helpers';

const saved: unknown[] = [];
const load = { fail: false };
const consents: [string, boolean][] = [];
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true, groups: [] } }) }));
vi.mock('../../src/frontend/services/memberDetails', () => ({
  myDetails: async () => load.fail ? Promise.reject(new Error('Offline.')) : ({ fullName: '', nickname: '', mobile: '0917', dateOfBirth: '', address: '', experienceLevel: 'beginner', medicalConditions: '', ecName: '', ecMobile: '', ecRelationship: '', tribe: '' }),
  saveMyDetails: async (uid: string, d: unknown) => { saved.push([uid, d]); },
}));

vi.mock('../../src/frontend/services/profilePhoto', () => ({
  myPhoto: async () => ({ url: '', shared: false }), savePhoto: async () => ({ url: '', shared: true }), removePhoto: async () => undefined,
  myPublicPhoto: async () => false, setPublicPhoto: async (uid: string, on: boolean) => { consents.push([uid, on]); },
}));

describe('my details', () => {
  it('loads saved details, nudges for an emergency contact, and saves tribe', async () => {
    renderAt('/account/details');
    expect(await screen.findByDisplayValue('0917', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Full name' })).toHaveAttribute('href', '#d-fullName');
    expect(screen.getByRole('link', { name: 'Emergency contact name' })).toBeInTheDocument();
    expect(screen.getByText(/For an MMS admin to confirm:/)).toHaveTextContent('account type');
    expect(screen.getByLabelText('Add photo')).toBeInTheDocument();
    expect(screen.getByText('a@x.com')).toBeInTheDocument();
    expect(screen.getByText('1 of 5 details filled')).toBeInTheDocument();
    expect(screen.getAllByText('Needed to register').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Save details' })).toBeDisabled(); // nothing changed yet
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ana Reyes' } });
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByText('2 of 5 details filled')).toBeInTheDocument(); // follows what is typed
    expect(screen.queryByRole('link', { name: 'Full name' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Annie' } });
    fireEvent.change(screen.getByLabelText('Sportsfest tribe'), { target: { value: 'mangyan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'Pasig' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'Pasig City' } }); // typed while saving
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument();
    expect(saved[0]).toMatchObject(['u1', { fullName: 'Ana Reyes', nickname: 'Annie', tribe: 'mangyan', mobile: '0917' }]);
  });

  it('offers no form to save over details it could not load', async () => {
    load.fail = true;
    renderAt('/account/details');
    expect(await screen.findByText(/Offline\./, {}, { timeout: 4000 })).toHaveAttribute('role', 'alert');
    expect(screen.queryByRole('button', { name: 'Save details' })).not.toBeInTheDocument();
    load.fail = false;
  });

  it('asks consent before showing the photo on public cards', async () => {
    renderAt('/account/details');
    fireEvent.click(await screen.findByLabelText(/Show my photo on public pages/, {}, { timeout: 5000 }));
    expect(await screen.findByText(/shows on your public cards/)).toBeInTheDocument();
    expect(consents).toEqual([['u1', true]]);
  });
});
