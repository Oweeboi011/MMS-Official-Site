import { toCloseoutReport } from '../../src/frontend/data/climbCloseout';
import { attendanceSheet, feedbackTables, statementTotals, trailLine } from '../../src/frontend/data/closeoutPrint';
import { EMPTY_DETAILS, detailsDraft, detailsInput, isHttpsLink, itineraryText, reportProgress, toDetails } from '../../src/frontend/data/closeoutTemplate';

const saved = toCloseoutReport('c1', {
  title: 'KXC',
  postClimb: {
    attendance: ['r1'],
    details: { classification: 'Training Climb', trailClass: 'Class 4', kmUp: '30', hrsUp: '27', days: '3', nights: '2', elevation: '2600',
      officials: [{ role: 'Team Leader', name: 'Cara' }], people: [{ name: 'Ana', type: 'Guest', positive: 'Good', negative: '' }, { name: 'Ben', type: 'member', positive: '', negative: 'Hot' }], preClimb: ['r1', 'r2'] },
    roster: [{ key: 'r1', name: 'Ana' }, { key: 'r2', name: 'Ben' }],
    contacts: [{ role: 'Guide', name: 'Haidy', mobile: '0956', notes: '' }],
    filedByName: 'Cara',
  },
  financial: { verifiedCollections: 200, feeLines: [{ label: 'Van', expected: 300, collected: 200 }], expenseLines: [{ label: 'Porter', amount: 50 }, { label: 'Medal', amount: 20 }],
    participants: [{ name: 'Ana', amounts: [150] }, { name: 'Ben', amounts: [50] }] },
});

describe('post climb report template', () => {
  it('reads the template fields, contacts, roster and money lines from the saved report', () => {
    expect(saved.details).toMatchObject({ classification: 'Training Climb', officials: [{ role: 'Team Leader', name: 'Cara' }], preClimb: ['r1', 'r2'], category: '' });
    expect(saved.contacts[0]).toEqual({ role: 'Guide', name: 'Haidy', mobile: '0956', notes: '' });
    expect(saved.filedByName).toBe('Cara');
    expect(saved.financial?.feeLines).toEqual([{ label: 'Van', expected: 300, collected: 200 }]);
  });

  it('starts the officials table with the template roles and drops unnamed ones on save', () => {
    const draft = EMPTY_DETAILS;
    expect(JSON.parse(draft.officials).map((r: { role: string }) => r.role)).toContain('Sweep Person');
    expect(detailsInput(draft).officials).toEqual([]);
    expect(detailsInput(detailsDraft(saved.details))).toMatchObject({ officials: [{ role: 'Team Leader', name: 'Cara' }], people: [{ name: 'Ana' }, { name: 'Ben' }], preClimb: ['r1', 'r2'] });
    expect(toDetails(null).itinerary).toEqual([]);
  });

  it('accepts only https photo links', () => {
    expect(isHttpsLink('')).toBe(true);
    expect(isHttpsLink('https://strava.app/x')).toBe(true);
    expect(isHttpsLink('javascript:alert(1)')).toBe(false);
  });

  it('builds the printed attendance sheet, feedback tables, statement totals and trail line', () => {
    expect(attendanceSheet(saved)).toEqual([{ n: 1, name: 'Ana', preClimb: true, proper: true }, { n: 2, name: 'Ben', preClimb: true, proper: false }]);
    expect(feedbackTables(saved.details.people)).toMatchObject({ others: [{ name: 'Ana' }], members: [{ name: 'Ben' }] });
    expect(statementTotals(saved)).toEqual({ columns: [200], expenses: 70 });
    expect(trailLine(saved.details)).toBe('Class 4 · 30 km / 27 h up · 3 days 2 nights · 2600 MASL');
  });
});

describe('itinerary text and report progress', () => {
  const withRows = detailsDraft({ itinerary: [{ day: 'Day 1', time: '08:00', activity: 'Start trek', masl: '920' }, { day: 'Day 1', time: '12:00', activity: 'Lunch' }, { day: 'Day 2', time: '04:00', activity: 'Wake up' }] });
  const base = { narrative: '', actualDates: '', actualLocation: '', actualItinerary: '', attendanceConfirmed: false, handoverDate: '', recipient: '', details: detailsDraft({}) };

  it('turns the timed itinerary into plain text grouped by day', () => {
    expect(itineraryText(withRows)).toBe('Day 1\n08:00 Start trek (920 MASL)\n12:00 Lunch\n\nDay 2\n04:00 Wake up');
    expect(itineraryText(detailsDraft({}))).toBe('');
  });

  it('names what Submit still needs; the itinerary table counts when the text box is empty', () => {
    expect(reportProgress(base, false).filter((p) => !p.done).map((p) => p.label)).toEqual(['What happened', 'Actual dates and place', 'Itinerary', 'Attendance confirmed']);
    const ready = { ...base, narrative: 'n', actualDates: 'd', actualLocation: 'l', attendanceConfirmed: true, details: withRows };
    expect(reportProgress(ready, false).every((p) => p.done)).toBe(true);
    expect(reportProgress(ready, true).at(-1)).toEqual({ label: 'Handover', done: false });
  });
});
