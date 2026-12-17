import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import About from '../../src/frontend/components/About';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const profileFacts = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('../../src/frontend/services/useSiteData', () => ({
  useExecom: () => [{ role: 'President', name: 'Ana Cruz', uid: 'ana' }],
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
  });
  afterEach(() => setSignedInHint(false));

  it('opens a public profile with published office and committee roles', async () => {
    render(<About />);
    fireEvent.click(screen.getByRole('button', { name: 'Ana Cruz' }));

    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('President', { exact: true })).toBeInTheDocument();
    expect(await within(profile).findByText('Chairperson', { exact: true })).toBeInTheDocument();
    expect(await within(profile).findByText('2025–2027 · Current')).toBeInTheDocument();
    expect(profileFacts.load).not.toHaveBeenCalled();
  });
});
