import { fireEvent, render as rtlRender, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import ActivityCalendar from '../../src/frontend/components/ActivityCalendar';
import type { CalendarEvent } from '../../src/frontend/lib/monthGrid';

const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>);
const viewer = vi.hoisted(() => ({ admin: false }));
vi.mock('../../src/frontend/services/useSignedIn', () => ({
  useSignedIn: () => ({ uid: 'u1', admin: viewer.admin, member: false, editor: false }),
}));
vi.mock('../../src/frontend/services/useSiteData', () => ({
  useSiteSettings: () => ({ contactName: 'Admer', contactPhone: '+63 945 683 1874', membershipEmail: 'join@example.org' }),
}));

const edits = vi.hoisted(() => ({ removed: [] as string[], saved: [] as unknown[], groups: ['tcom'] as string[], failure: undefined as Error | undefined, upload: vi.fn(async () => 'https://x.org/p.jpg') }));
vi.mock('../../src/frontend/services/useAccount', () => ({ useAccount: () => ({ status: 'signedIn', account: { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true, groups: edits.groups } }) }));
vi.mock('../../src/frontend/services/contentEntries', () => ({
  loadEntry: async (id: string) => ({ id, page: 'calendar', title: 'Poster night', data: { date: '2026-11-20', place: 'Hall' }, status: 'published', submittedBy: 'u9', submittedByName: 'Ben', reviewedBy: '', note: '', updatedAt: 1 }),
  saveEntry: async (_a: unknown, input: unknown) => {
    if (edits.failure) throw edits.failure;
    edits.saved.push(input);
  },
  removeCalendarEvent: async (_a: unknown, e: { title: string }, _d: unknown, planned: boolean) => { edits.removed.push(`${e.title}:${planned}`); },
}));
vi.mock('../../src/frontend/services/auth', () => ({ currentAccount: async () => ({ uid: 'a1', email: 'a@x.com', role: 'admin', emailVerified: true, name: 'Admin' }) }));
vi.mock('../../src/frontend/services/expenses', () => ({ loadExpenses: async () => [], saveExpenses: async () => undefined }));
vi.mock('../../src/frontend/services/uploads', () => ({ uploadPoster: edits.upload }));

const events: CalendarEvent[] = [
  { start: '2026-10-10', end: '2026-10-11', title: 'Mt. Marami open climb', kind: 'Climb', detail: 'Members & guests', details: 'Bring a headlamp.', url: 'https://example.org/marami' },
  { start: '2026-11-14', title: 'Wilderness First Aid', kind: 'Training' },
  { start: '2026-11-29', end: '2026-12-02', title: 'Mt. Kinabalu', kind: 'Special' },
];

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-20T04:00:00Z')); });
afterEach(() => { vi.useRealTimers(); edits.failure = undefined; edits.upload.mockReset(); edits.upload.mockResolvedValue('https://x.org/p.jpg'); });

describe('ActivityCalendar', () => {
  it('opens on the next month with activities and picks its first activity day', () => {
    render(<ActivityCalendar events={events} />);
    expect(screen.getByRole('heading', { level: 3, name: 'November 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saturday, November 14, 1 activity' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens on the next activity as climbs load, until someone picks a day', () => {
    const { rerender } = render(<ActivityCalendar events={events} />);
    const sooner = [...events, { start: '2026-10-24', title: 'Kibungan', kind: 'Open Climb', climbId: 'c1' }];
    rerender(<MemoryRouter><ActivityCalendar events={sooner} /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 3, name: 'October 2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    rerender(<MemoryRouter><ActivityCalendar events={[...sooner, { start: '2026-10-21', title: 'Talk', kind: 'Organization' }]} /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 3, name: 'November 2026' })).toBeInTheDocument();
  });

  it('counts upcoming and past events', () => {
    render(<ActivityCalendar events={events} />);
    expect(screen.getByText('2 upcoming · 1 past')).toBeInTheDocument();
    expect(screen.getByText('Show all 3 activities (1 past)')).toBeInTheDocument();
  });

  it('moves between months and shows the picked day', () => {
    render(<ActivityCalendar events={events} />);
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('heading', { level: 3, name: 'October 2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sunday, October 11, 1 activity' }));
    const panel = screen.getByRole('heading', { name: 'Sunday, October 11' }).parentElement as HTMLElement;
    expect(within(panel).getByText('Mt. Marami open climb')).toBeInTheDocument();
  });

  it('says so when the picked day is empty', () => {
    render(<ActivityCalendar events={events} />);
    fireEvent.click(screen.getByRole('button', { name: 'Monday, November 16' }));
    expect(screen.getByText('No activities on this day.')).toBeInTheDocument();
  });

  it('shows the timeline in date order, with finished ones marked and the next one flagged', () => {
    render(<ActivityCalendar events={events} />);
    const timeline = screen.getByRole('heading', { name: 'Timeline' }).nextElementSibling as HTMLElement;
    expect(timeline).not.toHaveAttribute('open'); // one long list: opens on request
    const items = within(timeline).getAllByRole('listitem');
    expect(items.map((li) => li.querySelector('strong')?.textContent)).toEqual(['Mt. Marami open climb', 'Wilderness First Aid', 'Mt. Kinabalu']);
    expect(within(items[0]).getByText('Done')).toBeInTheDocument();
    expect(within(items[1]).getByText('Next up')).toBeInTheDocument();
    expect(within(items[2]).queryByText('Next up')).toBeNull();
  });

  it('opens details with contact and actions from a calendar chip', () => {
    render(<ActivityCalendar events={events} />);
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Mt. Marami open climb' })[0]);
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(within(dialog).getByText('Bring a headlamp.')).toBeInTheDocument();
    expect(within(dialog).getByText(/Ask Admer · \+63 945 683 1874/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'More info (opens in new tab)' })).toHaveAttribute('href', 'https://example.org/marami');
    expect(within(dialog).getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+639456831874');
    expect(within(dialog).getByRole('link', { name: 'Email us' }).getAttribute('href')).toContain('mailto:join@example.org?subject=');
    expect(within(dialog).getByRole('link', { name: 'Google Calendar' })).toBeInTheDocument();
  });

  it('opens details from a timeline title', () => {
    render(<ActivityCalendar events={events} />);
    const timeline = screen.getByRole('heading', { name: 'Timeline' }).nextElementSibling as HTMLElement;
    fireEvent.click(within(timeline).getByRole('button', { name: 'Mt. Kinabalu' }));
    expect(screen.getByRole('dialog', { hidden: true })).toHaveAccessibleName('Mt. Kinabalu');
  });

  it('shows upcoming events as cards with date tile and actions, past ones left out', () => {
    render(<ActivityCalendar events={events} />);
    const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('ev-card'));
    expect(cards.map((c) => within(c).getByRole('heading', { level: 3 }).textContent)).toEqual(['Wilderness First Aid', 'Mt. Kinabalu']);
    expect(within(cards[0]).getByText(/^Sat, /).textContent).toMatch(/14/);
    expect(within(cards[1]).getByRole('button', { name: 'Share Mt. Kinabalu' })).toBeInTheDocument();
    fireEvent.click(within(cards[1]).getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('dialog', { name: 'Mt. Kinabalu' })).toBeInTheDocument();
  });

  it('opens the event from a shared link', () => {
    window.history.replaceState(null, '', '/activities/calendar?event=2026-11-14-Wilderness%20First%20Aid');
    render(<ActivityCalendar events={events} />);
    expect(screen.getByRole('dialog', { name: 'Wilderness First Aid' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.search).toBe('');
    window.history.replaceState(null, '', '/');
  });

  it('has no Going / Interested answers (removed 2026-12-14)', () => {
    render(<ActivityCalendar events={events} />);
    expect(screen.queryByRole('group', { name: /Your answer/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Going|Interested/ })).toBeNull();
  });

  it('shows a poster on the card cover and at the top of Details', () => {
    render(<ActivityCalendar events={[...events, { start: '2026-11-20', title: 'Poster night', kind: 'Organization', poster: 'https://x.org/p.jpg' }]} />);
    const card = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('Poster night')) as HTMLElement;
    expect(card.querySelector('.ev-cover img')).toHaveAttribute('src', 'https://x.org/p.jpg');
    fireEvent.click(within(card).getByRole('button', { name: 'Details' }));
    const dialog = screen.getByRole('dialog', { name: 'Poster night' });
    expect(within(dialog).getByRole('img', { name: 'Poster: Poster night' })).toHaveAttribute('src', 'https://x.org/p.jpg');
  });

  it('edits a sample event inside its modal: a filled-in Calendar entry', async () => {
    edits.saved = [];
    edits.groups = ['tcom'];
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload, search: '' });
    render(<ActivityCalendar events={events} />);
    fireEvent.click(within(screen.getAllByRole('listitem').find((li) => li.textContent?.includes('Mt. Kinabalu')) as HTMLElement).getByRole('button', { name: 'Details' }));
    const dialog = screen.getByRole('dialog', { name: 'Mt. Kinabalu' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Edit event' }));
    expect(await within(dialog).findByDisplayValue('Mt. Kinabalu')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Page')).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
    await vi.waitFor(() => expect(edits.saved).toEqual([{ id: undefined, page: 'calendar', title: 'Mt. Kinabalu', data: { date: '2026-11-29', endDate: '2026-12-02', kind: 'special', rosterId: '2026-11-29-mt-kinabalu' }, status: 'published' }]));
    expect(reload).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('opens a real event\'s entry, and says so when the account may not edit it', async () => {
    edits.groups = ['execom'];
    const poster = [{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', entryId: 'e7' }];
    const { unmount } = render(<ActivityCalendar events={poster} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    expect(await screen.findByLabelText('Place')).toHaveValue('Hall');
    unmount();
    edits.groups = ['tcom']; // TCom edits only what they sent
    render(<ActivityCalendar events={poster} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    expect(await screen.findByText(/can’t edit this event/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Edit event' })).toBeInTheDocument();
  });

  it('shows a save failure without losing event edits', async () => {
    edits.groups = ['execom'];
    edits.failure = new Error('The database denied this event save. Ask an admin to check your access and deployed rules.');
    render(<ActivityCalendar events={[{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', entryId: 'e7' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    fireEvent.change(await screen.findByLabelText('Place'), { target: { value: 'New hall' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The database denied this event save. Ask an admin to check your access and deployed rules.');
    expect(screen.getByLabelText('Place')).toHaveValue('New hall');
  });

  it('prevents closing the event modal until its poster upload finishes', async () => {
    edits.groups = ['execom'];
    let rejectUpload: (error: Error) => void = (error) => { throw error; };
    edits.upload.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectUpload = reject; }));
    render(<ActivityCalendar events={[{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', entryId: 'e7' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    const sections = await screen.findByRole('navigation', { name: 'Form sections' });
    fireEvent.click(within(sections).getByRole('button', { name: /Details/ }));
    fireEvent.change(screen.getByLabelText('Upload poster'), { target: { files: [new File(['image'], 'poster.png', { type: 'image/png' })] } });
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    rejectUpload(new Error('Upload unavailable'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Upload unavailable');
    expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled();
  });

  it('organizes event fields into steps and keeps edits when moving between them', async () => {
    edits.groups = ['execom'];
    render(<ActivityCalendar events={[{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', entryId: 'e7' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    fireEvent.change(await screen.findByLabelText('Place'), { target: { value: 'New hall' } });
    expect(await screen.findByRole('button', { name: 'Add expenses' })).toBeInTheDocument(); // any kind of event
    const sections = screen.getByRole('navigation', { name: 'Form sections' });
    fireEvent.click(within(sections).getByRole('button', { name: /Training/ }));
    fireEvent.change(screen.getByLabelText('What trainees will do'), { target: { value: 'Practice knots' } });
    fireEvent.click(within(sections).getByRole('button', { name: /Basics/ }));
    expect(screen.getByLabelText('Place')).toHaveValue('New hall');
    fireEvent.click(within(sections).getByRole('button', { name: /Training/ }));
    expect(screen.getByLabelText('What trainees will do')).toHaveValue('Practice knots');
  });

  it('lets an editor add training-hike officers in the conditional step', async () => {
    edits.saved = [];
    edits.groups = ['execom'];
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload, search: '' });
    render(<ActivityCalendar events={[{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', entryId: 'e7' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    fireEvent.change(await screen.findByLabelText('Type'), { target: { value: 'training' } });
    fireEvent.change(screen.getByLabelText('Hike or climb (training on a trail)'), { target: { value: '1' } });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Form sections' })).getByRole('button', { name: /Training/ }));
    const officers = screen.getByRole('group', { name: 'Officers joining (climb officers and training officers)' });
    fireEvent.click(within(officers).getByRole('button', { name: 'Add row' }));
    fireEvent.change(within(officers).getByLabelText('Name, row 1'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await vi.waitFor(() => expect(edits.saved).toHaveLength(1));
    const saved = edits.saved[0] as { data: Record<string, string> };
    expect(saved.data.hike).toBe('1');
    expect(JSON.parse(saved.data.officers)).toEqual([expect.objectContaining({ name: 'Ana' })]);
    vi.unstubAllGlobals();
  });

  it('offers training officers when a course is selected without the training type', async () => {
    edits.groups = ['execom'];
    render(<ActivityCalendar events={[{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', entryId: 'e7' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }));
    fireEvent.change(await screen.findByLabelText('Training course (shows the event on that training page)'), { target: { value: 'first-aid' } });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Form sections' })).getByRole('button', { name: /Training/ }));
    expect(screen.getByRole('group', { name: 'Officers joining (climb officers and training officers)' })).toBeInTheDocument();
  });

  it('shows a small poster in the day list that opens the event', () => {
    render(<ActivityCalendar events={[{ start: '2026-11-20', title: 'Poster night', kind: 'Organization', poster: 'https://x.org/p.jpg' }]} />);
    expect(document.querySelector('.cal-chip img')).toHaveAttribute('src', 'https://x.org/p.jpg'); // month grid, wide screens
    expect(document.querySelector('.cal-cell-poster')).toHaveAttribute('src', 'https://x.org/p.jpg'); // month grid, phones
    const thumb = within(document.querySelector('.cal-day') as HTMLElement).getByRole('button', { name: 'Details: Poster night' });
    expect(thumb.querySelector('img')).toHaveAttribute('src', 'https://x.org/p.jpg');
    fireEvent.click(thumb);
    expect(screen.getByRole('dialog', { name: 'Poster night' })).toBeInTheDocument();
  });

  it('lets only admins remove an event, after confirming in the modal', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload, search: '' });
    edits.removed = [];
    viewer.admin = false;
    const { unmount } = render(<ActivityCalendar events={[{ start: '2026-11-29', end: '2026-12-02', title: 'Mt. Kinabalu', kind: 'Special' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.queryByRole('button', { name: 'Remove event' })).toBeNull();
    unmount();
    viewer.admin = true;
    render(<ActivityCalendar events={[{ start: '2026-11-29', end: '2026-12-02', title: 'Mt. Kinabalu', kind: 'Special' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove event' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Keep it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove event' }));
    expect(await screen.findByRole('heading', { name: 'Remove “Mt. Kinabalu”?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove event' }));
    await vi.waitFor(() => expect(edits.removed).toEqual(['Mt. Kinabalu:true'])); // a planned event: kept as removed
    expect(reload).toHaveBeenCalled();
    vi.unstubAllGlobals();
    viewer.admin = false;
  });

  it('opens an Open Climb with a link to sign up, and no Edit or Remove', () => {
    viewer.admin = true;
    render(<ActivityCalendar events={[{ start: '2026-11-20', end: '2026-11-22', title: 'Mt. Pulag', kind: 'Open Climb', climbId: 'c1' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    const dialog = screen.getByRole('dialog', { name: 'Mt. Pulag' });
    expect(within(dialog).getByRole('link', { name: 'View climb and sign up' })).toHaveAttribute('href', '/climbs/c1');
    expect(within(dialog).queryByRole('button', { name: 'Edit event' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Remove event' })).toBeNull();
    viewer.admin = false;
  });
});
