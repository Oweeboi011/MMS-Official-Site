import { toClimbDetail } from '../../src/frontend/data/climbDetail';
import { announcedClimbs, climbEvents, splitSchedule, toClimb } from '../../src/frontend/data/climbs';
import { climbOf, withClimbEvents, withoutRepeats } from '../../src/frontend/data/calendarMerge';
import { fromManilaDay, manilaDay, manilaYear, manilaYearStart } from '../../src/frontend/lib/manila';

const now = new Date('2026-11-09T04:00:00Z'); // Nov 9 noon, Manila

describe('Manila dates', () => {
  it('uses the Manila calendar day and year', () => {
    expect(manilaDay(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
    expect(manilaYear(new Date('2026-12-31T15:59:59Z'))).toBe(2026);
    expect(manilaYearStart(2026).toISOString()).toBe('2025-12-31T16:00:00.000Z');
    expect(fromManilaDay('2026-11-09').toISOString()).toBe('2026-11-08T16:00:00.000Z');
  });
});

describe('toClimb', () => {
  it('reads a bare elevation as metres, with or without a thousands comma, and keeps typed units', () => {
    const elevation = (v: unknown) => toClimb({ title: 'T', elevation: v }, now)?.elevation;
    expect(elevation('2087')).toBe('2,087m');
    expect(elevation('2,926')).toBe('2,926m');
    expect(elevation('633m')).toBe('633m');
    expect(elevation('')).toBeUndefined();
  });

  it('maps the old Open Climbs shape', () => {
    const c = toClimb({ id: 'x', title: 'Mt. Pulag', location: 'Benguet', type: 'major', status: 'closed', difficulty: '7/9', elevation: 2926,
      startDate: new Date('2026-11-19T16:00:00Z'), endDate: new Date('2026-11-21T16:00:00Z') }, now);
    expect(c).toMatchObject({ id: 'x', type: 'Major', status: 'Closed', difficulty: 'Advanced', rating: '7/9', elevation: '2,926m',
      day: '20', month: 'Nov', dates: 'Nov 20–22', over: false });
  });

  it('carries the round-trip distance for the schedule', () => {
    expect(toClimb({ roundTripDistance: '12 km' }, now)?.distance).toBe('12 km');
  });

  it('accepts YYYY-MM-DD dates and spans months', () => {
    expect(toClimb({ title: 'K', startDate: '2026-11-29', endDate: '2026-12-02' }, now)).toMatchObject({ dates: 'Nov 29 – Dec 2', difficulty: 'Not yet rated', type: 'Minor' });
  });

  it('is over once marked completed or the last Manila day has passed', () => {
    expect(toClimb({ status: 'completed', startDate: '2026-12-01' }, now)?.over).toBe(true);
    expect(toClimb({ startDate: '2026-11-08' }, now)?.over).toBe(true);
    expect(toClimb({ startDate: '2026-11-08', endDate: '2026-11-09' }, now)?.over).toBe(false); // last day is today
  });

  it('drops drafts and cancelled climbs, keeps postponed', () => {
    expect(toClimb({ status: 'draft' }, now)).toBeNull();
    expect(toClimb({ status: 'cancelled' }, now)).toBeNull();
    expect(toClimb({ cancellationStatus: 'cancelled' }, now)).toBeNull();
    expect(toClimb({ cancellationStatus: 'postponed', startDate: '2026-12-01' }, now)).toMatchObject({ postponed: true, over: false });
  });
});

describe('splitSchedule', () => {
  it('orders upcoming soonest first and keeps only this year\'s completed, newest first', () => {
    const climbs = ['2026-12-05', '2026-11-20', '2026-03-01', '2026-06-01', '2025-12-01'].map((d) => toClimb({ title: d, startDate: d }, now)!);
    const { upcoming, completed } = splitSchedule(climbs, 2026);
    expect(upcoming.map((c) => c.title)).toEqual(['2026-11-20', '2026-12-05']);
    expect(completed.map((c) => c.title)).toEqual(['2026-06-01', '2026-03-01']);
  });
});

describe('toClimbDetail', () => {
  it('collects stats, hides drafts, keeps cancelled with a flag', () => {
    const d = toClimbDetail({ title: 'T', elevation: '633m', difficulty: '3/9', trailClass: 2, roundTripDistance: '8 km', thingsToBring: ['Water', '', 4] }, now)!;
    expect(d.stats).toEqual([{ value: '633m', label: 'Elevation' }, { value: '3/9 · Beginner-friendly', label: 'Difficulty' }, { value: 'Class 2 · Simple hiking', label: 'Trail class' }, { value: '8 km', label: 'Round trip' }]);
    expect(d.thingsToBring).toEqual(['Water']);
    expect(toClimbDetail({ status: 'draft' }, now)).toBeNull();
    expect(toClimbDetail({ status: 'cancelled' }, now)?.cancelled).toBe(true);
  });
});

describe('Open Climbs on the calendar', () => {
  const now = new Date('2026-11-01T00:00:00Z');
  const pulag = toClimb({ id: 'c1', title: 'Mt. Pulag', status: 'open', startDate: '2026-11-20', endDate: '2026-11-22', location: 'Benguet', type: 'major', difficulty: '3/9' }, now)!;
  const undated = toClimb({ id: 'c2', title: 'TBA climb', status: 'open' }, now)!;

  it('turns each dated climb into an event linked to its page', () => {
    expect(climbEvents([pulag, undated])).toEqual([{
      start: '2026-11-20', end: '2026-11-22', title: 'Mt. Pulag', kind: 'Open Climb', detail: 'Benguet', details: expect.stringContaining('Moderate (3/9)'), climbId: 'c1',
    }]);
  });

  it('carries an https poster to the calendar, never another scheme', () => {
    const withPoster = toClimb({ id: 'c3', title: 'Batulao', status: 'open', startDate: '2026-11-28', poster: 'https://x.test/p.jpg' }, now)!;
    const bad = toClimb({ id: 'c4', title: 'Bad', status: 'open', startDate: '2026-11-29', poster: 'javascript:alert(1)' }, now)!;
    expect(climbEvents([withPoster, bad]).map((e) => e.poster)).toEqual(['https://x.test/p.jpg', undefined]);
  });

  it('keeps a different calendar event even when it shares the climb dates', () => {
    const events = [
      { start: '2026-11-20', end: '2026-11-22', title: 'Mt. Pulag via Tawangan', kind: 'Open Climb' },
      { start: '2026-11-14', title: 'Wilderness First Aid', kind: 'Training' },
    ];
    expect(withClimbEvents(events, climbEvents([pulag]), '2026-09-01').map((e) => e.title)).toEqual(['Wilderness First Aid', 'Mt. Pulag via Tawangan', 'Mt. Pulag']);
    expect(withClimbEvents(events, [], '2026-09-01')).toBe(events);
  });

  it('matches a climb to its announcement whatever the dash', () => {
    const climb = { start: '2026-11-07', end: '2026-11-08', title: 'Mt. Timbak - Mt. Tabayoc', kind: 'Open Climb', climbId: 'c7' };
    const entry = { start: '2026-11-07', end: '2026-11-08', title: 'Mt. Timbak – Mt. Tabayoc', kind: 'Open Climb', entryId: 'e7', rosterId: 'r7' };
    expect(withClimbEvents([entry], [climb], '2026-09-01')).toEqual([climb]);
    expect(withClimbEvents([{ ...entry, end: '2026-11-09' }], [climb], '2026-09-01')).toHaveLength(2);
    for (const own of [{ kind: 'Outreach' }, { course: 'bmcm' }, { itinerary: '[{}]' }, { details: 'Its own plan' }]) expect(climbOf({ ...entry, ...own }, [climb])).toBeUndefined();
    expect(withClimbEvents([{ ...entry, poster: 'https://x/p.jpg' }], [climb], '2026-09-01')).toEqual([expect.objectContaining({ climbId: 'c7', poster: 'https://x/p.jpg' })]);
    const planned = withClimbEvents([{ ...entry, details: 'Plan' }], [climb], '2026-09-01');
    expect(planned).toHaveLength(2); // pickers still find it
    expect(withoutRepeats(planned)).toEqual([expect.objectContaining({ climbId: 'c7' })]); // the calendar lists it once
    expect(withClimbEvents([entry], [{ ...climb, kind: 'Training' }], '2026-09-01')).toHaveLength(1);
    expect(withClimbEvents([entry], [{ ...climb, postponed: true }], '2027-01-01')).toEqual([]); // never happened
    const session = { ...entry, title: climb.title, course: 'bmcm', rosterId: undefined };
    expect(withClimbEvents([session], [climb], '2026-09-01')).toHaveLength(2); // its attendance hangs on it
    const outreach = { ...entry, title: climb.title, kind: 'Outreach' };
    expect(withClimbEvents([outreach], [climb], '2026-09-01')).toHaveLength(2);
    const moved = { ...entry, start: '2027-02-13', end: undefined, rosterId: 'r7' }; // the new date of a postponed climb
    expect(withClimbEvents([moved], [{ ...climb, postponed: true }], '2027-01-01')).toEqual([moved]);
    expect(climbOf(moved, [{ ...climb, postponed: true }])).toBeUndefined();
    const record = { ...climb, kind: 'Training' };
    expect(withoutRepeats([{ ...session, kind: 'Training' }, record])).toEqual([record]);
    expect(withoutRepeats([session, record])).toEqual([record]); // a course on any type
    const other = { ...session, title: 'Orientation', trainingRecordId: 'c7' };
    expect(withoutRepeats([other, session, record])).toEqual([other, session]); // never hidden behind a hidden record
    expect(climbOf({ ...entry, start: '2026-11-01' }, [{ ...climb, rosterId: 'r7' }])?.climbId).toBe('c7'); // moved, same roster
  });

  it('lists a session once, not again as the Training record it links to', () => {
    const session = { start: '2027-01-16', end: '2027-01-17', title: 'BMC Proper', kind: 'Training', course: 'bmcm', trainingRecordId: 'b27' };
    const record = { start: '2027-01-16', end: '2027-04-24', title: 'BMCM 2027', kind: 'Training', climbId: 'b27' };
    const hike = { start: '2027-03-27', title: 'Major hike', kind: 'Training', climbId: 'c9' };
    const all = withClimbEvents([session], [record, hike], '2026-09-01');
    expect(all).toHaveLength(3); // the trainee tracker still reads the record
    expect(withoutRepeats(all).map((e) => e.title)).toEqual(['BMC Proper', 'Major hike']);
    expect(withoutRepeats([{ ...session, removed: true }, record])).toHaveLength(2);
  });
});

describe('planned and announced climbs', () => {
  const now = new Date('2026-12-22T04:00:00Z');
  it('lists a planned climb without dates as dates to follow, after dated ones', () => {
    const planned = toClimb({ id: 'p', title: 'Mt. Talinis', status: 'planned', type: 'major' }, now)!;
    expect(planned.status).toBe('Planned');
    expect(planned.dates).toBe('Dates to follow');
    const dated = toClimb({ id: 'd', title: 'Later', status: 'open', type: 'minor', startDate: new Date('2027-02-01T00:00:00+08:00') }, now)!;
    expect(splitSchedule([planned, dated], 2026).upcoming.map((c) => c.id)).toEqual(['d', 'p']);
  });
  it('announces future calendar open and special climbs without a climb page', () => {
    const entries = [
      { id: 'g2', title: 'Mt. G2', data: { date: '2027-04-16', endDate: '2027-04-19', place: 'Sibuyan, Romblon', kind: 'climb' } },
      { id: 'fuji', title: 'Mt. Fuji', data: { date: '2027-08-06', place: 'Japan', kind: 'special' } },
      { id: 'bmcm', title: 'Training', data: { date: '2027-04-03', kind: 'training' } },
      { id: 'old', title: 'Old', data: { date: '2026-01-01', kind: 'climb' } },
      { id: 'dup', title: 'Dup', data: { date: '2027-02-01', kind: 'climb' } },
    ];
    const dup = toClimb({ id: 'd', title: 'Dup climb', status: 'open', type: 'minor', startDate: new Date('2027-02-01T00:00:00+08:00') }, now)!;
    const out = announcedClimbs(entries, [dup], now);
    expect(out.map((c) => [c.eventId, c.type, c.status])).toEqual([['g2', 'Open Climb', 'Planned'], ['fuji', 'Special', 'Planned']]);
    expect(out[0].location).toBe('Sibuyan, Romblon');
  });
});
