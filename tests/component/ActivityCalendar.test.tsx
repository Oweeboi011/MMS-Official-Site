import { fireEvent, render, screen, within } from '@testing-library/react';
import ActivityCalendar from '../../src/frontend/components/ActivityCalendar';
import type { CalendarEvent } from '../../src/frontend/lib/monthGrid';

vi.mock('../../src/frontend/services/useSiteData', () => ({
  useSiteSettings: () => ({ contactName: 'Admer', contactPhone: '+63 945 683 1874', membershipEmail: 'join@example.org' }),
}));

const events: CalendarEvent[] = [
  { start: '2026-10-10', end: '2026-10-11', title: 'Mt. Marami open climb', kind: 'Climb', detail: 'Members & guests', details: 'Bring a headlamp.', url: 'https://example.org/marami' },
  { start: '2026-11-14', title: 'Wilderness First Aid', kind: 'Training' },
  { start: '2026-11-29', end: '2026-12-02', title: 'Mt. Kinabalu', kind: 'Special' },
];

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-20T04:00:00Z')); });
afterEach(() => vi.useRealTimers());

describe('ActivityCalendar', () => {
  it('opens on the next month with activities and picks its first activity day', () => {
    render(<ActivityCalendar events={events} />);
    expect(screen.getByRole('heading', { level: 3, name: 'November 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saturday, November 14, 1 activity' })).toHaveAttribute('aria-pressed', 'true');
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

  const timelineOf = () => screen.getByRole('heading', { name: 'Timeline' }).nextElementSibling as HTMLElement;

  it('lists upcoming activities first and flags the next one, with earlier ones behind a toggle', () => {
    render(<ActivityCalendar events={events} />);
    const timeline = timelineOf();
    const titles = () => within(timeline).getAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent);
    expect(titles()).toEqual(['Wilderness First Aid', 'Mt. Kinabalu']);
    expect(within(within(timeline).getAllByRole('listitem')[0]).getByText('Next up')).toBeInTheDocument();
    const toggle = within(timeline).getByRole('button', { name: 'Show 1 earlier activity' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(titles()).toEqual(['Mt. Marami open climb', 'Wilderness First Aid', 'Mt. Kinabalu']);
    expect(within(within(timeline).getAllByRole('listitem')[0]).getByText('Done')).toBeInTheDocument();
    expect(within(timeline).getByRole('button', { name: 'Hide earlier activities' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows everything, with no toggle, when nothing is upcoming', () => {
    vi.setSystemTime(new Date('2027-01-05T04:00:00Z'));
    render(<ActivityCalendar events={events} />);
    expect(within(timelineOf()).getAllByRole('listitem')).toHaveLength(3);
    expect(within(timelineOf()).queryByRole('button', { name: /earlier/ })).toBeNull();
  });

  it('opens details with contact and actions from a calendar chip', () => {
    render(<ActivityCalendar events={events} />);
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Mt. Marami open climb' })[0]);
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(within(dialog).getByText('Bring a headlamp.')).toBeInTheDocument();
    expect(within(dialog).getByText(/Admer · \+63 945 683 1874 · join@example.org/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'More info' })).toHaveAttribute('href', 'https://example.org/marami');
    expect(within(dialog).getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+639456831874');
    expect(within(dialog).getByRole('link', { name: 'Email us' }).getAttribute('href')).toContain('mailto:join@example.org?subject=');
    expect(within(dialog).getByRole('button', { name: 'Add to calendar' })).toBeInTheDocument();
  });

  it('opens details from a timeline title', () => {
    render(<ActivityCalendar events={events} />);
    fireEvent.click(within(timelineOf()).getByRole('button', { name: 'Mt. Kinabalu' }));
    expect(screen.getByRole('dialog', { hidden: true })).toHaveAccessibleName('Mt. Kinabalu');
  });
});
