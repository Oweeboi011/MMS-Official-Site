import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import ClimbFinder from '../../src/frontend/components/ClimbFinder';
import { climbFinder, type OpenClimb } from '../../src/frontend/data/content';
import { recommendClimbs } from '../../src/frontend/lib/recommend';

const schedule = vi.hoisted(() => ({ value: null as null | { upcoming: unknown[]; completed: unknown[]; loading: boolean } }));
vi.mock('../../src/frontend/services/useSiteData', async (orig) => {
  const real = await orig<typeof import('../../src/frontend/services/useSiteData')>();
  return { ...real, useClimbSchedule: (year: number | null) => schedule.value ?? real.useClimbSchedule(year) };
});

const fixture: OpenClimb[] = [
  { day: '10', month: 'Oct', dates: 'Oct 10–11', title: 'Easy Hill', location: 'Rizal', difficulty: 'Easy', type: 'Minor', status: 'Open' },
  { day: '24', month: 'Oct', dates: 'Oct 24–26', title: 'Hard Peak', location: 'Benguet', difficulty: 'Advanced', type: 'Major', status: 'Open' },
];
const openClimbs = fixture;

describe('ClimbFinder', () => {
  beforeEach(() => { schedule.value = { upcoming: fixture.map((c) => ({ ...c, over: false })), completed: [], loading: false }; });

  it('stays hidden while loading and when no climbs are coming up', () => {
    schedule.value = { upcoming: [], completed: [], loading: false };
    const { container, rerender } = render(<MemoryRouter><ClimbFinder /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
    schedule.value = { upcoming: [], completed: [], loading: true };
    rerender(<MemoryRouter><ClimbFinder /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows no picks until the joiner answers', () => {
    render(<MemoryRouter><ClimbFinder /></MemoryRouter>);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('lists the recommended open climbs for first-timers and links to the survey', () => {
    render(<MemoryRouter><ClimbFinder /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('Never, first time'));
    const expected = recommendClimbs(openClimbs, climbFinder.options[0].difficulties).map((c) => c.title);
    const items = screen.queryAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent);
    expect(items).toEqual(expected);
    expect(screen.getByRole('link', { name: /how to join a climb/i })).toHaveAttribute('href', '/membership/join#climb-first');
    expect(screen.getByRole('link', { name: 'tell us how it went' })).toHaveAttribute('href', '/surveys');
  });
});
