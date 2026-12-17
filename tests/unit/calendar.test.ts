import { calendarFileName, climbEntry, eventEntry, googleCalendarUrl, icsOf } from '../../src/frontend/data/calendar';

const climbCalendar = (c: Parameters<typeof climbEntry>[0], origin: string, stamp: Date) => { const e = climbEntry(c, origin); return e && icsOf(e, stamp); };
const eventCalendar = (e: Parameters<typeof eventEntry>[0], stamp: Date) => icsOf(eventEntry(e), stamp);

const stamp = new Date('2026-11-10T01:02:03.456Z');
const climb = { id: 'abc', title: 'Mt. Pulag, Benguet; day 1', location: 'Benguet', dates: 'Nov 20-22', start: new Date('2026-11-20T00:00:00+08:00'), end: new Date('2026-11-22T00:00:00+08:00') };

describe('add to calendar', () => {
  it('writes one all-day event; the end date is the day after the last day', () => {
    const ics = climbCalendar(climb, 'https://www.metropolitanms.org', stamp) ?? '';
    expect(ics).toContain('DTSTART;VALUE=DATE:20261120');
    expect(ics).toContain('DTEND;VALUE=DATE:20261123');
    expect(ics).toContain('DTSTAMP:20261110T010203Z');
    expect(ics).toContain('UID:abc@metropolitanms.org');
    expect(ics).toContain(String.raw`SUMMARY:Mt. Pulag\, Benguet\; day 1`);
    expect(ics).toContain('URL:https://www.metropolitanms.org/climbs/abc');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('is a one-day event without an end date, and absent without a start', () => {
    expect(climbCalendar({ ...climb, end: undefined }, 'https://x.test', stamp)).toContain('DTEND;VALUE=DATE:20261121');
    expect(climbCalendar({ ...climb, start: undefined }, 'https://x.test', stamp)).toBeNull();
  });

  it('folds lines over 75 bytes and names the file after the climb', () => {
    const ics = climbCalendar({ ...climb, title: 'x'.repeat(120) }, 'https://x.test', stamp) ?? '';
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(calendarFileName('Mt. Pulag & Co.')).toBe('mt-pulag-co.ics');
    expect(calendarFileName('???')).toBe('climb.ics');
  });
});

describe('calendar activity file', () => {
  it('is all-day, ends the day after the last day, and carries place and details', () => {
    const ics = eventCalendar({ title: 'Mt. Polis', start: '2027-02-20', end: '2027-02-21', detail: 'Bauko, Mountain Province', details: 'Cook fest' }, stamp);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270220');
    expect(ics).toContain('DTEND;VALUE=DATE:20270222');
    expect(ics).toContain(String.raw`LOCATION:Bauko\, Mountain Province`);
    expect(ics).toContain('DESCRIPTION:Cook fest');
    expect(eventCalendar({ title: 'x', start: '2026-12-31' }, stamp)).toContain('DTEND;VALUE=DATE:20270101');
  });
  it('gives an event a plain UID from its date and title', () => {
    expect(eventCalendar({ title: 'School supply drive', start: '2026-12-05' }, new Date(Date.UTC(2026, 0, 1)))).toContain('UID:2026-12-05-school-supply-drive@metropolitanms.org');
  });
});

describe('Google Calendar link', () => {
  it('fills in title, all-day dates, place and details', () => {
    const url = new URL(googleCalendarUrl(eventEntry({ title: 'Mt. Polis & co', start: '2027-02-20', end: '2027-02-21', detail: 'Bauko', details: 'Cook fest' })));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(Object.fromEntries(url.searchParams)).toEqual({ action: 'TEMPLATE', text: 'Mt. Polis & co', dates: '20270220/20270222', details: 'Cook fest', location: 'Bauko' });
  });
});
