import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import About from '../../src/frontend/components/About';
import { officers } from '../../src/frontend/data/officers';
import { subpageContent } from '../../src/frontend/data/subpages';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const profileFacts = vi.hoisted(() => ({ load: vi.fn(), useFallback: false }));
vi.mock('../../src/frontend/services/useSiteData', () => ({
  useExecom: (fallback: typeof officers) => profileFacts.useFallback ? fallback : [{ role: 'President', name: 'Ana Cruz', uid: 'ana' }],
  useHeading: () => ({ eyebrow: 'About', title: 'Our story', intro: 'A mountaineering community.' }),
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  loadOfficers: async () => [{ id: 'president', uid: 'ana', name: 'Ana Cruz', role: 'President', body: 'execom', term: '2025–2027', current: true }],
  loadClimbLog: async () => [],
  loadCommittees: async () => [{ id: 'tcom', title: 'TCom', headUid: 'ana', headName: 'Ana Cruz', headTitle: 'Chairperson', description: 'Runs training.' }],
}));
vi.mock('../../src/frontend/services/profileFacts', () => ({ loadProfileFacts: profileFacts.load }));

describe('About member cards', () => {
  beforeEach(() => {
    setSignedInHint(false);
    profileFacts.load.mockClear();
    profileFacts.load.mockResolvedValue({ groups: [], batch: null });
    profileFacts.useFallback = false;
  });
  afterEach(() => setSignedInHint(false));

  it('opens a public profile with published office and committee roles', async () => {
    render(<About />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ana Cruz' }));

    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('President', { exact: true })).toBeInTheDocument();
    expect(await within(profile).findByText('Chairperson', { exact: true })).toBeInTheDocument();
    expect(await within(profile).findByText('2025–2027 · Current')).toBeInTheDocument();
    expect(profileFacts.load).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'Admer Dablio', role: 'President' },
    { name: 'Kenneth Esguerra', role: 'Vice President' },
    { name: 'Daniella Ruanes', role: 'Secretary' },
    { name: 'Elizabeth Villacino', role: 'Treasurer' },
  ])('opens $name’s linked Leadership account from the fallback homepage', async ({ name, role }) => {
    profileFacts.useFallback = true;
    setSignedInHint(true);
    const leadership = subpageContent['/about/leadership'].find((block) => block.type === 'people' && block.eyebrow === 'Executive Committee');
    if (!leadership || leadership.type !== 'people') throw new Error('Executive Committee list is missing.');
    const person = leadership.items.find((item) => item.name === name && item.role === role);
    if (!person?.uid) throw new Error('Leadership account is missing.');

    render(<About />);
    fireEvent.click(await screen.findByRole('button', { name }));

    await screen.findByRole('dialog', { name: `${name}'s profile` });
    await waitFor(() => expect(profileFacts.load).toHaveBeenCalledWith(person.uid));
  });

  it('does not open a different account for an unlinked fallback officer', async () => {
    profileFacts.useFallback = true;
    setSignedInHint(true);
    render(<About />);
    fireEvent.click(await screen.findByRole('button', { name: 'Raven Arguelles' }));
    const profile = await screen.findByRole('dialog', { name: "Raven Arguelles's profile" });
    await within(profile).findByRole('heading', { name: /Roles in MMS/ });
    expect(profileFacts.load).not.toHaveBeenCalled();
  });
});
