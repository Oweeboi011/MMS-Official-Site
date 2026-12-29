import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { MemberSummary } from '../../src/frontend/components/members/ProfileButton';
import About from '../../src/frontend/components/About';
import { officers } from '../../src/frontend/data/officers';
import { subpageContent } from '../../src/frontend/data/subpages';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

const profileFacts = vi.hoisted(() => ({ load: vi.fn(), climbs: vi.fn(), officers: vi.fn(), committees: vi.fn(), useFallback: false }));
vi.mock('../../src/frontend/services/useSiteData', () => ({
  useExecom: (fallback: typeof officers) => profileFacts.useFallback ? fallback : [{ role: 'President', name: 'Ana Cruz', uid: 'ana' }],
  useHeading: () => ({ eyebrow: 'About', title: 'Our story', intro: 'A mountaineering community.' }),
}));
vi.mock('../../src/frontend/services/publicData', () => ({
  loadOfficers: profileFacts.officers,
  loadClimbLog: async () => [],
  loadCommittees: profileFacts.committees,
}));
vi.mock('../../src/frontend/services/profileFacts', () => ({ loadProfileFacts: profileFacts.load }));
vi.mock('../../src/frontend/services/profileClimbs', () => ({ loadProfileClimbs: profileFacts.climbs }));

describe('About member cards', () => {
  beforeEach(() => {
    setSignedInHint(false);
    profileFacts.load.mockClear();
    profileFacts.load.mockResolvedValue({ groups: [], batch: null });
    profileFacts.climbs.mockReset();
    profileFacts.climbs.mockResolvedValue([]);
    profileFacts.officers.mockReset();
    profileFacts.officers.mockResolvedValue([{ id: 'president', uid: 'ana', name: 'Ana Cruz', role: 'President', body: 'execom', term: '2025–2027', current: true }]);
    profileFacts.committees.mockReset();
    profileFacts.committees.mockResolvedValue([{ id: 'tcom', title: 'TCom', headUid: 'ana', headName: 'Ana Cruz', headTitle: 'Chairperson', description: 'Runs training.' }]);
    profileFacts.useFallback = false;
  });
  afterEach(() => { cleanup(); setSignedInHint(false); });

  it('opens a public profile with published office and committee roles', async () => {
    render(<About />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ana Cruz' }));

    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('President', { exact: true })).toBeInTheDocument();
    expect(await within(profile).findByText('Chairperson', { exact: true })).toBeInTheDocument();
    expect(await within(profile).findByText('2025–2027 · Current')).toBeInTheDocument();
    expect(profileFacts.load).not.toHaveBeenCalled();
  });

  it('shows a linked member’s batch and MMS roles on the card and profile to signed-in viewers', async () => {
    setSignedInHint(true);
    profileFacts.load.mockResolvedValue({ groups: ['tcom'], batch: 2020 });
    render(<About />);
    const card = (await screen.findByRole('button', { name: 'Ana Cruz' })).closest<HTMLElement>('.officer');
    if (!card) throw new Error('Member card is missing.');
    expect(await within(card).findByText(/Batch 2020/)).toBeInTheDocument();
    expect(within(card).getByText(/Chairperson.*TCom/)).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('Batch 2020')).toBeInTheDocument();
    expect(within(profile).getByText('Chairperson')).toBeInTheDocument();
  });

  it('shows current and incoming MMS roles on the card and current, incoming and past roles in the profile modal', async () => {
    setSignedInHint(true);
    profileFacts.officers.mockResolvedValue([
      { id: 'president', uid: 'ana', name: 'Ana Cruz', role: 'President', body: 'execom', term: '2025–2027', current: true },
      { id: 'old-vp', uid: 'ana', name: 'Ana Cruz', role: 'Vice President', body: 'execom', term: '2021–2023', current: true },
      { id: 'old-tcc', uid: 'ana', name: 'Ana Cruz', role: 'TCC', body: 'tcomm', term: '2022', current: false },
      { id: 'next-pro', uid: 'ana', name: 'Ana Cruz', role: 'PRO', body: 'execom', term: '2099', current: true },
    ]);
    render(<About />);
    const card = (await screen.findByRole('button', { name: 'Ana Cruz' })).closest<HTMLElement>('.officer');
    if (!card) throw new Error('Member card is missing.');
    expect(await within(card).findByText(/President.*ExeCom/)).toBeInTheDocument();
    expect(within(card).queryByText(/Vice President.*ExeCom/)).toBeNull();
    expect(within(card).queryByText(/Training Committee Chairman.*TCom/)).toBeNull();
    expect(within(card).getByText(/^Incoming Public Relations Officer.*ExeCom/)).toBeInTheDocument(); // elected, term not started

    fireEvent.click(within(card).getByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('President', { exact: true })).toBeInTheDocument();
    expect(within(profile).getByText('Vice President')).toBeInTheDocument();
    expect(within(profile).getByText('Training Committee Chairman (TCC)')).toBeInTheDocument();
    expect(within(profile).getByText('2021–2023 · Past')).toBeInTheDocument();
    expect(within(profile).getByText('2022 · Past')).toBeInTheDocument();
    expect(within(profile).getByText('Incoming Public Relations Officer (PRO)')).toBeInTheDocument();
  });

  it('names a founder under their name, by linked account or typed name, but not twice on their own card', async () => {
    setSignedInHint(true);
    const { rerender } = render(<MemberSummary uid="QBIPNT85d9fMPZWfoX8EhtqNCBR2" name="Long Henson" />);
    expect(await screen.findByText('Founding member · MMS · 1994')).toBeInTheDocument();
    rerender(<MemberSummary uid="" name="Long Henson" />);
    expect(await screen.findByText('Founding member · MMS · 1994')).toBeInTheDocument();
    rerender(<MemberSummary uid="" name="Long Henson" shownRole="Founding member" />);
    expect(screen.queryByText(/Founding member/)).toBeNull();
    rerender(<MemberSummary uid="other" name="Long Henson" />);
    await waitFor(() => expect(profileFacts.load).toHaveBeenCalledWith('other'));
    expect(screen.queryByText(/Founding member/)).toBeNull(); // another account with the same name
  });

  it('removes account batch and roles from cards after sign-out', async () => {
    setSignedInHint(true);
    profileFacts.load.mockResolvedValue({ groups: ['tcom'], batch: 2020 });
    render(<About />);
    expect(await screen.findByText(/Batch 2020/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('Batch 2020')).toBeInTheDocument();
    act(() => setSignedInHint(false));
    await waitFor(() => expect(screen.queryByText(/Batch 2020/)).not.toBeInTheDocument());
  });

  it('keeps published roles visible and allows a retry when account details cannot load', async () => {
    setSignedInHint(true);
    profileFacts.load.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue({ groups: [], batch: 2020 });
    render(<About />);
    expect(await screen.findByText('Account roles and batch could not be loaded.')).toBeInTheDocument();
    expect(screen.getByText(/Chairperson.*TCom/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry member details for Ana Cruz' }));
    expect(await screen.findByText('Batch 2020')).toBeInTheDocument();
    expect(screen.queryByText('Account roles and batch could not be loaded.')).not.toBeInTheDocument();
  });

  it('keeps account details visible when published roles fail to load', async () => {
    setSignedInHint(true);
    profileFacts.load.mockResolvedValue({ groups: ['tcom'], batch: 2020 });
    profileFacts.officers.mockResolvedValue(undefined);
    render(<About />);
    expect(await screen.findByText('Batch 2020')).toBeInTheDocument();
    expect(screen.getByText('Published roles could not be loaded.')).toBeInTheDocument();
  });

  it('shows recent joined and led climbs only in a signed-in opened profile', async () => {
    profileFacts.climbs.mockResolvedValue([
      { id: 'a', title: 'Recent climb', start: Date.UTC(2026, 0, 1), end: Date.UTC(2026, 0, 1), dates: '', kind: 'minor', joined: true, roles: ['Leader'] },
    ]);
    setSignedInHint(true);
    render(<MemoryRouter><About /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Ana Cruz' })).toBeInTheDocument();
    expect(profileFacts.climbs).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByRole('link', { name: 'Recent climb' })).toHaveAttribute('href', '/climbs/a');
    expect(within(profile).getByText('Joined · Leader')).toBeInTheDocument();
    act(() => setSignedInHint(false));
    await waitFor(() => expect(within(profile).queryByText('Recent climb')).not.toBeInTheDocument());
  });

  it('allows retrying recent climbs after a load failure', async () => {
    profileFacts.climbs.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue([{ id: 'a', title: 'Recent climb', start: 1, dates: '', kind: '', joined: true, roles: [] }]);
    setSignedInHint(true);
    render(<MemoryRouter><About /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('Recent climbs could not be loaded.')).toBeInTheDocument();
    fireEvent.click(within(profile).getByRole('button', { name: 'Retry recent climbs' }));
    expect(await within(profile).findByRole('link', { name: 'Recent climb' })).toBeInTheDocument();
  });

  it('keeps published profile roles and allows retry when account details fail', async () => {
    setSignedInHint(true);
    profileFacts.load.mockRejectedValue(new Error('Unavailable'));
    render(<About />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('Account roles and batch could not be loaded.')).toBeInTheDocument();
    expect(within(profile).getByText('President', { exact: true })).toBeInTheDocument();
    profileFacts.load.mockResolvedValue({ groups: [], batch: 2020 });
    fireEvent.click(within(profile).getByRole('button', { name: 'Retry profile details' }));
    expect(await within(profile).findByText('Batch 2020')).toBeInTheDocument();
    expect(within(profile).queryByText('Account roles and batch could not be loaded.')).not.toBeInTheDocument();
  });

  it('keeps account details and available committee roles when published offices fail', async () => {
    setSignedInHint(true);
    profileFacts.load.mockResolvedValue({ groups: [], batch: 2020 });
    profileFacts.officers.mockResolvedValue(undefined);
    render(<About />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ana Cruz' }));
    const profile = await screen.findByRole('dialog', { name: "Ana Cruz's profile" });
    expect(await within(profile).findByText('Published roles could not be loaded.')).toBeInTheDocument();
    expect(within(profile).getByText('Batch 2020')).toBeInTheDocument();
    expect(within(profile).getByText('Chairperson')).toBeInTheDocument();
  });

  it.each([
    { name: 'Admer Dablio', role: 'President' },
    { name: 'Kenneth Esguerra', role: 'Vice President' },
    { name: 'Elizabeth Villocino', role: 'Secretary' },
    { name: 'Daniella Ruanes', role: 'Treasurer' },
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
    await waitFor(() => expect(profileFacts.load).toHaveBeenCalledTimes(4));
    profileFacts.load.mockClear();
    fireEvent.click(await screen.findByRole('button', { name: 'Raven Arguelles' }));
    const profile = await screen.findByRole('dialog', { name: "Raven Arguelles's profile" });
    await within(profile).findByRole('heading', { name: /Roles in MMS/ });
    expect(profileFacts.load).not.toHaveBeenCalled();
  });
});
