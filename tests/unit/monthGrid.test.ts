import { eventsOnDay, firstEventDay, initialMonth, isPast, monthGrid, relativeLabel, shiftMonth, type CalendarEvent } from '../../src/frontend/lib/monthGrid';

const events: CalendarEvent[] = [
  { start: '2026-10-10', end: '2026-10-11', title: 'Marami', kind: 'Climb' },
  { start: '2026-11-29', end: '2026-12-02', title: 'Kinabalu', kind: 'Special' },
  { start: '2026-12-19', title: 'Party', kind: 'Club' },
];

describe('monthGrid', () => {
  it('covers a month in whole Sunday-first weeks, with neighbouring days filling the edges', () => {
    const weeks = monthGrid({ year: 2026, month: 9 }); // October 2026 starts on a Thursday
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe('2026-09-27');
    expect(weeks[0][4]).toBe('2026-10-01');
    expect(weeks[4][6]).toBe('2026-10-31');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('adds a sixth week when the month needs one', () => {
    expect(monthGrid({ year: 2026, month: 7 })).toHaveLength(6); // August 2026: Saturday the 1st, 31 days
  });

  it('wraps months across years', () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe('events by day', () => {
  it('finds multi-day events on every day they cover, across a month end', () => {
    expect(eventsOnDay(events, '2026-10-11').map((e) => e.title)).toEqual(['Marami']);
    expect(eventsOnDay(events, '2026-12-01').map((e) => e.title)).toEqual(['Kinabalu']);
    expect(eventsOnDay(events, '2026-12-03')).toEqual([]);
  });

  it('tells finished from upcoming using the Manila day it is given', () => {
    expect(isPast(events[0], '2026-10-12')).toBe(true);
    expect(isPast(events[0], '2026-10-11')).toBe(false);
  });
});

describe('initialMonth', () => {
  it('opens on the month of an ongoing or upcoming activity', () => {
    expect(initialMonth(events, '2026-12-01')).toEqual({ year: 2026, month: 11 });
  });
  it('skips finished activities, and falls back to the latest month', () => {
    expect(initialMonth(events, '2026-10-20')).toEqual({ year: 2026, month: 10 });
    expect(initialMonth(events, '2027-03-01')).toEqual({ year: 2026, month: 11 });
    expect(initialMonth([], '2026-12-01')).toEqual({ year: 2026, month: 11 });
  });
  it('finds the first activity day of a month', () => {
    expect(firstEventDay(events, { year: 2026, month: 11 })).toBe('2026-12-19');
    expect(firstEventDay(events, { year: 2027, month: 0 })).toBeNull();
  });
});

describe('relativeLabel', () => {
  const today = '2026-11-10';
  const ev = (start: string, end?: string) => ({ start, end, title: 'x', kind: 'Climb' });

  it('says when an activity is on, tomorrow or soon', () => {
    expect(relativeLabel(ev('2026-11-08', '2026-11-12'), today)).toBe('Happening now');
    expect(relativeLabel(ev('2026-11-10'), today)).toBe('Happening now');
    expect(relativeLabel(ev('2026-11-11'), today)).toBe('Tomorrow');
    expect(relativeLabel(ev('2026-11-25'), today)).toBe('In 15 days');
  });

  it('says nothing for finished or far-off activities', () => {
    expect(relativeLabel(ev('2026-11-01'), today)).toBe('');
    expect(relativeLabel(ev('2027-03-01'), today)).toBe('');
    expect(relativeLabel(ev('2027-01-09'), today)).toBe('In 60 days');
    expect(relativeLabel(ev('2027-01-10'), today)).toBe('');
  });
});
