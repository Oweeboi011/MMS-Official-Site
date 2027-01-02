import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from '../../src/frontend/App';
import { renderAt } from '../helpers';
import { setSignedInHint } from '../../src/frontend/lib/signedInHint';

// Firestore answers are injected; the REST client itself is covered in unit/liveContent.
const live = vi.hoisted(() => ({ entries: null as Record<string, unknown>[] | null, settings: null as Record<string, unknown> | null, announcements: null as Record<string, unknown>[] | null, climbs: null as Record<string, unknown>[] | null, climb: null as Record<string, unknown> | null, addresses: null as Map<string, string> | null, officers: [{ body: 'execom', role: 'President', name: 'Live President', current: true, order: 1 }] as Record<string, unknown>[] }));
const profile = vi.hoisted(() => ({ batch: 2021, groups: [] as string[] }));
vi.mock('../../src/frontend/services/publicData', () => ({
  publicReadsEnabled: true,
  loadSettings: async () => live.settings,
  announcementsLoader: () => async () => live.announcements,
  entriesLoader: () => async () => live.entries,
  loadClimbLog: async () => live.climbs,
  climbsLoader: () => async () => live.climbs,
  loadPlannedClimbs: async () => null,
  loadMerch: async () => [],
  loadClimbAddresses: async () => live.addresses,
  climbLoader: async () => live.climb,
  loadSurveys: async () => null,
  loadFaqs: async () => null,
  loadProgramPages: async () => null,
  loadCommittees: async () => null,
  loadGlossary: async () => null,
  loadMedia: async () => null,
  loadSiteStats: async () => [{ members: 391, activeMembers: 36, batches: 27, climbsCompleted: 14 }],
  loadOfficers: async () => live.officers,
  loadCurrentOfficers: async () => [{ body: 'execom', role: 'President', name: 'Live President', current: true, order: 1 }],
}));

vi.mock('../../src/frontend/services/weather', () => ({
  useForecast: () => ({ status: 'ready', message: '', coords: { lat: 16.6, lng: 120.9 }, days: [{ date: '2026-11-20', label: 'Fri, Nov 20 · Rain', max: 14, min: 6, rainChance: 80 }] }),
}));
vi.mock('../../src/frontend/services/profileFacts', () => ({ loadProfileFacts: async () => profile }));

describe('pages read site content from Firestore', () => {
  beforeEach(() => {
    setSignedInHint(false);
    live.settings = null;
    live.entries = null;
    live.announcements = null;
    live.climbs = null;
    live.climb = null;
    live.addresses = null;
    live.officers = [{ body: 'execom', role: 'President', name: 'Live President', current: true, order: 1 }];
  });

  it('shows real member counts on the Members page, never sample numbers', async () => {
    renderAt('/community/members');
    expect(await screen.findByText('391')).toBeInTheDocument();
    expect(screen.getByText('Active in the last 12 months')).toBeInTheDocument();
    expect(screen.queryByText('480+')).not.toBeInTheDocument();
    expect(screen.queryByText('Ana Villanueva')).not.toBeInTheDocument();
  });

  it('shows no sample news while Firestore has nothing', async () => {
    renderAt('/media/news');
    expect(await screen.findByText(/No announcements yet/)).toBeInTheDocument();
    expect(screen.queryByText('Mt. Marami open climb this weekend')).not.toBeInTheDocument();
  });

  it('does not publish sample personal contact details or generic social links', () => {
    renderAt('/media/news');
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).queryByText('Admer Dablio')).not.toBeInTheDocument();
    expect(within(footer).queryByText('+63 945 683 1874')).not.toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: 'Facebook' })).not.toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
  });

  it('keeps the sample calendar while nothing is published', async () => {
    renderAt('/activities/calendar');
    expect((await screen.findAllByText('Mt. Marami open climb')).length).toBeGreaterThan(0); // sample while nothing is published
  });

  it('keeps different planned events visible when a published event shares their date', async () => {
    live.entries = [
      { title: 'Pulag climb', data: { date: '2026-12-12', endDate: '2026-12-13', kind: 'climb', place: 'Benguet' } },
      { title: 'Training day', data: { date: '2026-12-05', kind: 'training' } },
    ];
    renderAt('/activities/calendar');
    expect((await screen.findAllByText('Pulag climb')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Dec 12–13').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Nasugbu Trilogy').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mt. Kinabalu').length).toBeGreaterThan(0); // other planned events stay
  });

  it('links a published training session to its own page with course details', async () => {
    const day = new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10);
    live.entries = [{ id: 'e1', title: 'Rope work', data: { date: day, kind: 'training', course: 'bmcm', place: 'Marikina wall', activities: 'Knots and belay', expectations: 'Be on time', needs: 'Harness\nGloves' } }];
    renderAt('/training/bmcm');
    expect((await screen.findAllByRole('link', { name: 'Rope work' }))[0]).toHaveAttribute('href', `/events/${day}-m--rope-work`);
    const At = () => { const l = useLocation(); return <p data-testid="at">{l.pathname + l.search + l.hash}</p>; };
    render(<MemoryRouter initialEntries={['/events/e1?from=mail#trainees']}><App /><At /></MemoryRouter>); // an entry-id link forwards
    expect(await screen.findByRole('heading', { level: 1, name: 'Rope work' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('at')).toHaveTextContent(`/events/${day}-m--rope-work?from=mail#trainees`));
    expect(screen.getByText('Knots and belay')).toBeInTheDocument();
    expect(screen.getByText('Gloves')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All training courses' })).toHaveAttribute('href', '/training/bmcm');
  });

  it('gives a planned BMCM session its own page with sample details, marked as sample', async () => {
    renderAt('/events/2027-03-20-m--indoor-wall-climb');
    expect(await screen.findByRole('heading', { level: 1, name: 'Indoor Wall Climb' })).toBeInTheDocument();
    expect(screen.getByText(/Sample event/)).toBeInTheDocument();
    expect(screen.getByText(/belay practice/)).toBeInTheDocument();
  });

  it('gives organization events their own page', async () => {
    renderAt('/events/2027-05-08-panagbangi-mms-2027-sportsfest');
    expect(await screen.findByRole('heading', { level: 1, name: 'Panagbangi MMS 2027 Sportsfest' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Calendar of activities' })).toHaveAttribute('href', '/activities/calendar');
  });

  it('shows published video entries on a page that has no sample content', async () => {
    live.entries = [{ title: 'Pulag highlights', data: { kind: 'video', url: 'https://youtu.be/x' } }];
    renderAt('/media/videos');
    expect(await screen.findByRole('heading', { name: 'Pulag highlights' })).toBeInTheDocument();
  });

  it('lists completed open climbs in the climb log instead of the sample log', async () => {
    live.climbs = [{ title: 'Mt. Livetest', type: 'minor', status: 'completed', startDate: new Date('2026-10-03T00:00:00Z'), endDate: new Date('2026-10-04T00:00:00Z'), registrationCount: 22 }];
    renderAt('/explore/climb-log');
    expect(await screen.findByText('Mt. Livetest')).toBeInTheDocument();
    expect(screen.getByText('Oct 3–4, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Mt. Apo (Kidapawan)')).not.toBeInTheDocument(); // sample row
  });

  it('shows published announcements and the saved settings', async () => {
    live.announcements = [{ title: 'Live climb news', summary: 'S', category: 'Climbs', publishedAt: new Date('2026-11-09T02:00:00Z') }];
    live.settings = { previewNotice: 'Banner from settings', membershipEmail: 'join@mms.org', socials: { facebook: 'https://facebook.com/mms' } };
    renderAt('/media/news');
    expect(await screen.findByRole('heading', { name: 'Live climb news' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Banner from settings');
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'join@mms.org' })).toHaveAttribute('href', 'mailto:join@mms.org');
    expect(within(footer).getByRole('link', { name: 'Facebook' })).toHaveAttribute('href', 'https://facebook.com/mms');
  });

  it('lists only live officers on the leadership page, no sample names beside them', async () => {
    renderAt('/about/leadership');
    expect(await screen.findByText('Live President')).toBeInTheDocument();
    expect(screen.queryByText('Faye Roderos')).not.toBeInTheDocument(); // sample TComm
    expect(screen.queryByRole('heading', { name: /^Past leaders/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Upcoming leaders' })).not.toBeInTheDocument();
  });

  it('keeps linked leader names separate from batch and role metadata', async () => {
    live.officers = [{ body: 'execom', role: 'President', name: 'Live President', uid: 'member-1', current: true, order: 1 }];
    setSignedInHint(true);
    renderAt('/about/leadership');

    const name = await screen.findByRole('button', { name: 'Live President' });
    expect(name.closest('.profile-button')).toBeInTheDocument();
    const batch = await screen.findByText('Batch 2021');
    expect(batch.closest('.profile-button-summary')).toBeInTheDocument();
    expect(screen.getByText('President · ExeCom')).toBeInTheDocument();
  });

  it('opens the linked profile of a past board member under the year', async () => {
    live.officers = [{ body: 'bot', role: 'Trustee', name: 'Former Trustee', uid: 'former', current: false, term: '2020–2022', order: 1 }];
    renderAt('/about/leadership');
    expect(await screen.findByRole('heading', { name: 'Past leaders, 2022' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Former Trustee' }));
    expect(await screen.findByRole('dialog', { name: "Former Trustee's profile" })).toBeInTheDocument();
  });

  it('keeps current leaders apart from past ones, grouped by year', async () => {
    live.officers = [
      ...live.officers,
      { body: 'tcomm', role: 'TCC', name: 'Live TCC', current: true, order: 1 },
      { body: 'execom', role: 'President', name: 'Former President', current: true, term: '2022–2023', order: 1 },
      { body: 'tcomm', role: 'TCC', name: 'Former TCC', current: false, term: '2024', order: 1 },
      { body: 'tcomm', role: 'TCC', name: 'Next TCC', current: true, term: '2099', order: 1 },
    ];
    renderAt('/about/leadership');
    expect(await screen.findByText('Live President')).toBeInTheDocument();
    const section = (name: string) => within(screen.getByRole('heading', { name }).closest('section')!);
    const pastExecom = section('Past leaders, 2023');
    expect(pastExecom.getByText('Former President')).toBeInTheDocument();
    expect(pastExecom.getByText('ExeCom · 2022–2023')).toBeInTheDocument();
    expect(pastExecom.queryByText('Former TCC')).not.toBeInTheDocument();
    expect(pastExecom.queryByText('Live President')).not.toBeInTheDocument();
    const pastTcom = section('Past leaders, 2024');
    expect(pastTcom.getByText('Former TCC')).toBeInTheDocument();
    expect(pastTcom.getByText('TCom · 2024')).toBeInTheDocument();
    expect(pastTcom.queryByText('Live TCC')).not.toBeInTheDocument();
    expect(pastTcom.queryByText('Next TCC')).not.toBeInTheDocument();
    expect(screen.getByText('Live TCC')).toBeInTheDocument();
    expect(screen.getAllByText('Former President')).toHaveLength(1);
    expect(screen.getAllByText('Former TCC')).toHaveLength(1);
    const upcoming = within(screen.getByRole('heading', { name: 'Upcoming leaders' }).closest('section')!);
    expect(upcoming.getByText('Next TCC')).toBeInTheDocument();
    expect(upcoming.getByText('TCom · 2099')).toBeInTheDocument();
    expect(screen.getAllByText('Next TCC')).toHaveLength(1);
  });

  it('shows no sample contact while Firestore is still answering', () => {
    live.settings = { membershipEmail: 'join@mms.org' };
    renderAt('/');
    expect(screen.queryByRole('link', { name: 'membership@example.com' })).not.toBeInTheDocument();
  });

  describe('open climbs', () => {
    const year = new Date().getFullYear();
    const at = (days: number) => new Date(Date.now() + days * 86400_000);

    it('lists upcoming climbs and this year’s completed ones, hides drafts and cancelled', async () => {
      live.climbs = [
        { id: 'a', title: 'Live Upcoming', status: 'open', type: 'major', startDate: at(10), difficulty: '4/9', maxParticipants: 20, registrationCount: 20 },
        { id: 'b', title: 'Live Done', status: 'completed', type: 'minor', startDate: new Date(Date.UTC(year, 0, 2)) },
        { id: 'c', title: 'Live Draft', status: 'draft', startDate: at(5) },
        { id: 'd', title: 'Live Cancelled', status: 'open', cancellationStatus: 'cancelled', startDate: at(6) },
      ];
      renderAt('/activities/open-climbs');
      expect(await screen.findByRole('heading', { name: 'Live Upcoming' })).toBeInTheDocument();
      expect(screen.getByText(/Moderate \(4\/9\)/)).toBeInTheDocument();
      expect(screen.getByText('Full · waitlist')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: `Completed in ${year}` })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Live Done' })).toBeInTheDocument();
      expect(screen.queryByText('Live Draft')).not.toBeInTheDocument();
      expect(screen.queryByText('Live Cancelled')).not.toBeInTheDocument();
    });

    it('lists training (BMCM) climbs on the BMCM page, not on Open Climbs', async () => {
      live.climbs = [
        { id: 'a', title: 'Live Open', status: 'open', type: 'minor', startDate: at(10) },
        { id: 't', title: 'Live Training', status: 'open', type: 'training', startDate: at(12) },
      ];
      renderAt('/activities/open-climbs');
      expect(await screen.findByRole('heading', { name: 'Live Open' })).toBeInTheDocument();
      expect(screen.queryByText('Live Training')).not.toBeInTheDocument();
      renderAt('/training/bmcm');
      const list = (await screen.findByRole('heading', { name: 'Training climbs.' })).closest('section')!;
      expect(await within(list).findByRole('heading', { name: 'Live Training' })).toBeInTheDocument();
      expect(within(list).queryByText('Live Open')).not.toBeInTheDocument();
    });

    it('shows a past year without sample climbs', async () => {
      renderAt(`/activities/open-climbs?year=${year - 1}`);
      expect(await screen.findByText(`No climbs recorded for ${year - 1} yet.`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: `Climbs in ${year - 1}.` })).toBeInTheDocument();
    });
  });

  describe('climb page', () => {
    const soon = new Date(Date.now() + 10 * 86400_000);

    it('shows the climb, its stats, packing list and share links', async () => {
      live.climb = { id: 'pulag', title: 'Mt. Pulag', location: 'Benguet', type: 'major', status: 'open', startDate: soon, difficulty: '7/9', elevation: 2926, jumpOff: 'Ranger station', description: 'Sea of clouds.',
        fees: [{ label: 'Guide Fee', amount: '1500' }, { label: 'Guest Fee', amount: '450', optional: true, isGuestFee: true }, { label: 'Van', amount: 'TBA', optional: true, note: 'if availed' }],
        officers: [{ role: 'Team Leader', name: 'Ana Cruz', userId: 'u1' }] };
      renderAt('/climbs/pulag');
      expect(await screen.findByRole('heading', { level: 1, name: 'Mt. Pulag' })).toBeInTheDocument();
      expect(screen.getByText('2,926m')).toBeInTheDocument();
      expect(screen.getByText('Ranger station')).toBeInTheDocument();
      expect(screen.getByText('Sea of clouds.')).toBeInTheDocument();
      expect(screen.getByText('Head lamp')).toBeInTheDocument();
      expect(screen.getByRole('row', { name: /Guide Fee/ })).toHaveTextContent('₱1,500');
      expect(screen.getByText(/Member total/).closest('p')).toHaveTextContent('₱1,500');
      expect(screen.getByText('+ ₱450 Guest Fee for non-members')).toBeInTheDocument();
      expect(screen.getByText('Optional, only if availed')).toBeInTheDocument();
      expect(screen.getByText('if availed')).toBeInTheDocument();
      expect(screen.getByText('Ana Cruz')).toBeInTheDocument();
      const share = screen.getByRole('group', { name: 'Share this climb' });
      expect(within(share).getByRole('link', { name: 'Facebook' }).getAttribute('href')).toContain(encodeURIComponent('/climbs/pulag'));
      expect(within(share).getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/account/sign-in?new=1'); // account first
    });

    it('shows weather, trail maps and photos with a lightbox (arrows browse, Close closes)', async () => {
      live.climb = { id: 'p', title: 'Mt. Pulag', status: 'open', startDate: soon, location: 'Kabayan, Benguet',
        trailMaps: [{ label: 'Akiki', allTrailsUrl: 'https://www.alltrails.com/trail/philippines/benguet/akiki', komootUrl: 'https://www.komoot.com/tour/123?share_token=abc' }, { label: 'Ambangeg', googleMapsUrl: 'https://www.google.com/maps/@16.58,120.89,13z' }],
        // eslint-disable-next-line sonarjs/no-clear-text-protocols -- the http photo must be dropped
        trailImages: ['https://img.example/1.jpg', 'https://img.example/2.jpg', 'http://insecure/3.jpg'], waterSourceNote: 'Boil first.',
        itinerary: [{ day: 'Day 1', entries: [{ time: '04:00', activity: 'Start trek' }, { time: '', activity: '' }] }, { day: 'Day 2', entries: [] }] };
      renderAt('/climbs/p');
      expect(await screen.findByText('Fri, Nov 20 · Rain')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Windy' }).getAttribute('href')).toContain('16.6,120.9');
      expect(screen.getByTitle('Mt. Pulag trail map (AllTrails)')).toHaveAttribute('src', expect.stringContaining('alltrails.com/widget/trail/philippines/benguet/akiki'));
      expect(screen.getByTitle('Mt. Pulag route (Komoot)')).toHaveAttribute('src', expect.stringContaining('/tour/123/embed?share_token=abc'));
      fireEvent.click(screen.getByRole('button', { name: 'Ambangeg' }));
      expect(screen.getByTitle('Mt. Pulag location map')).toHaveAttribute('src', expect.stringContaining('maps.google.com/maps?q=16.58%2C120.89'));
      expect(screen.getByText(/Boil first\./)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Day 1' })).toBeInTheDocument();
      expect(screen.getByText('Start trek')).toBeInTheDocument();
      expect(screen.getByText('Times are Philippine time (UTC+8).')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Day 2' })).not.toBeInTheDocument(); // empty day dropped
      const thumbs = screen.getAllByRole('button', { name: /Open photo/ });
      expect(thumbs).toHaveLength(2); // http photo dropped
      fireEvent.click(thumbs[0]);
      const box = screen.getByRole('dialog', { name: 'Mt. Pulag photo 1 of 2' });
      fireEvent.keyDown(box, { key: 'ArrowRight' });
      expect(screen.getByRole('dialog', { name: 'Mt. Pulag photo 2 of 2' })).toBeInTheDocument();
      fireEvent.keyDown(box, { key: 'Escape' }); // only Close closes
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('offers Google Calendar and a calendar file for an upcoming climb, and not for a cancelled one', async () => {
      const made: Blob[] = [];
      URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { made.push(b as Blob); return 'blob:ics'; });
      URL.revokeObjectURL = vi.fn();
      live.climb = { id: 'cal', title: 'Mt. Pulag', status: 'open', startDate: soon, location: 'Benguet' };
      const { unmount } = renderAt('/climbs/cal');
      fireEvent.click(await screen.findByRole('button', { name: 'Apple, Outlook or phone (.ics)' }));
      expect(screen.getByRole('link', { name: 'Google Calendar' }).getAttribute('href')).toContain('text=Mt.+Pulag');
      expect(made[0].type).toContain('text/calendar');
      expect(await made[0].text()).toContain('SUMMARY:Mt. Pulag');
      unmount();
      live.climb = { id: 'gone', title: 'Mt. Gone', status: 'cancelled', startDate: soon };
      renderAt('/climbs/gone');
      expect(await screen.findByText('This climb was cancelled.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Apple, Outlook or phone (.ics)' })).not.toBeInTheDocument();
    });

    it('explains a cancelled climb instead of hiding the shared link', async () => {
      live.climb = { id: 'x', title: 'Mt. Gone', status: 'cancelled', startDate: soon };
      renderAt('/climbs/x');
      expect(await screen.findByText('This climb was cancelled.')).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Share this climb' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /How to join/ })).not.toBeInTheDocument();
    });

    it('drops the payment deadline and requirements once a climb is over', async () => {
      live.climb = { id: 'p', title: 'Mt. Past', status: 'open', startDate: new Date('2026-01-10T00:00:00Z'), requiredDocs: [{ key: 'waiver', label: 'Signed waiver' }] };
      renderAt('/climbs/p');
      expect(await screen.findByRole('heading', { name: 'Fees' })).toBeInTheDocument();
      expect(screen.queryByText('Payment due by:')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Requirements' })).not.toBeInTheDocument();
    });

    const Where = () => <output data-testid="at">{useLocation().pathname}</output>;
    const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /><Where /></MemoryRouter>);

    it('moves a link by id to the readable address and shares that one', async () => {
      live.climb = { id: 'AbC1', title: 'Mt. Pulag', status: 'open', startDate: soon };
      live.addresses = new Map([['AbC1', 'mt-pulag-2027']]);
      open('/climbs/AbC1');
      expect(await screen.findByRole('heading', { level: 1, name: 'Mt. Pulag' })).toBeInTheDocument();
      await vi.waitFor(() => expect(screen.getByTestId('at')).toHaveTextContent('/climbs/mt-pulag-2027'));
      expect(screen.getByRole('link', { name: 'Facebook' }).getAttribute('href')).toContain(encodeURIComponent('/climbs/mt-pulag-2027'));
    });

    it('opens a Training record on the event that links it: one page per event', async () => {
      live.climb = { id: 'Rec1', title: 'BMCM 2027', status: 'open', type: 'training', startDate: soon };
      live.addresses = new Map([['Rec1', 'bmcm-2027']]);
      live.entries = [{ id: 'e1', page: 'calendar', status: 'published', title: 'Course Proper', data: { date: '2027-01-16', kind: 'training', course: 'bmcm', trainingRecordId: 'Rec1' } }];
      open('/climbs/bmcm-2027');
      expect(await screen.findByRole('heading', { level: 1, name: 'Course Proper' })).toBeInTheDocument();
      expect(screen.getByTestId('at')).toHaveTextContent('/events/2027-01-16-m--course-proper');
      expect(await screen.findByRole('link', { name: /Sign in to register/ })).toHaveAttribute('href', '/climbs/Rec1/register');
    });

    it('keeps last year’s climbs on the calendar and sends an empty calendar copy to the climb', async () => {
      const lastYear = new Date(Date.UTC(new Date().getUTCFullYear() - 1, 5, 10));
      const iso = lastYear.toISOString().slice(0, 10);
      live.climb = { id: 'Bak1', title: 'Bakun Trilogy', status: 'completed', type: 'major', startDate: lastYear, endDate: lastYear, description: 'Three peaks in three days.' };
      live.climbs = [live.climb];
      live.addresses = new Map([['Bak1', 'bakun-trilogy']]);
      live.entries = [{ id: 'e9', page: 'calendar', status: 'published', title: 'Bakun Trilogy', data: { date: iso, endDate: iso, kind: 'climb' } }];
      open('/events/e9');
      expect(await screen.findByText(/Three peaks in three days/)).toBeInTheDocument();
      expect(screen.getByTestId('at')).toHaveTextContent('/climbs/');
    });

    it('still opens the calendar copy from the financial report', async () => {
      live.climbs = [{ id: 'Bak1', title: 'Bakun Trilogy', status: 'completed', type: 'major', startDate: '2026-11-28', endDate: '2026-11-30' }];
      live.entries = [{ id: 'e9', page: 'calendar', status: 'published', title: 'Bakun Trilogy', data: { date: '2026-11-28', endDate: '2026-11-30', kind: 'climb' } }];
      open('/events/e9?own=1');
      expect(await screen.findByRole('heading', { level: 1, name: 'Bakun Trilogy' })).toBeInTheDocument();
      expect(screen.getByTestId('at')).toHaveTextContent('/events/');
    });

    it('says when a climb does not exist', async () => {
      renderAt('/climbs/nope');
      expect(await screen.findByRole('heading', { name: 'Climb not found' })).toBeInTheDocument();
    });
  });
});
