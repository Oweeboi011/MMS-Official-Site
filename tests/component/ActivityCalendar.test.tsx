import { fireEvent, render, screen, within } from '@testing-library/react';
import ActivityCalendar from '../../src/frontend/components/ActivityCalendar';
import type { CalendarEvent } from '../../src/frontend/lib/monthGrid';

const events: CalendarEvent[] = [
  { start: '2026-10-10', end: '2026-10-11', title: 'Mt. Marami open climb', kind: 'Climb', detail: 'Members & guests' },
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

  it('shows the timeline in date order, with finished ones marked and the next one flagged', () => {
    render(<ActivityCalendar events={events} />);
    const timeline = screen.getByRole('heading', { name: 'Timeline' }).nextElementSibling as HTMLElement;
    const items = within(timeline).getAllByRole('listitem');
    expect(items.map((li) => li.querySelector('strong')?.textContent)).toEqual(['Mt. Marami open climb', 'Wilderness First Aid', 'Mt. Kinabalu']);
    expect(within(items[0]).getByText('Done')).toBeInTheDocument();
    expect(within(items[1]).getByText('Next up')).toBeInTheDocument();
    expect(within(items[2]).queryByText('Next up')).toBeNull();
  });
});
