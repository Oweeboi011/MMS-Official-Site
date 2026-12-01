import { calendarEditLink, dateLabel, entryBlocks, entryPageOf } from '../../src/frontend/data/entryBlocks';

describe('dateLabel', () => {
  it('writes one day, a range in a month, and a range across months', () => {
    expect(dateLabel('2026-12-05')).toBe('Dec 5');
    expect(dateLabel('2026-12-05', '2026-12-07')).toBe('Dec 5–7');
    expect(dateLabel('2026-11-29', '2026-12-02')).toBe('Nov 29 – Dec 2');
    expect(dateLabel('2026-12-05', '2026-12-05')).toBe('Dec 5');
    expect(dateLabel('')).toBe('');
  });
});

describe('entryBlocks', () => {
  const doc = (title: string, data: Record<string, string>) => ({ title, data });

  it('turns calendar entries into calendar events with a labelled type', () => {
    const [block] = entryBlocks('/activities/calendar', [doc('B', { date: '2026-12-12', endDate: '2026-12-13', kind: 'event' }), doc('A', { date: '2026-12-05', kind: 'climb', place: 'Tanay' }), doc('No date', { kind: 'event' })]);
    expect(block).toMatchObject({ type: 'calendar', events: [
      { start: '2026-12-12', end: '2026-12-13', title: 'B', kind: 'Organization' },
      { start: '2026-12-05', title: 'A', kind: 'Climb or hike', detail: 'Tanay' },
    ] });
    expect((block as { events: unknown[] }).events).toHaveLength(2);
  });

  it('puts each media kind on its own page', () => {
    const docs = [doc('Album', { kind: 'album', url: 'https://x.com/a' }), doc('Clip', { kind: 'video', url: 'https://x.com/v' })];
    expect(entryBlocks('/media/photos', docs)[0]).toMatchObject({ items: [{ title: 'Album', href: 'https://x.com/a' }] });
    expect(entryBlocks('/media/videos', docs)[0]).toMatchObject({ items: [{ title: 'Clip' }] });
    expect(entryBlocks('/media/publications', docs)).toEqual([]);
  });

  it('splits membership sections between the benefits and join pages', () => {
    const docs = [doc('Fees', { section: 'fees', body: 'One.\n\nTwo.' }), doc('Steps', { section: 'steps', body: 'Go.' })];
    expect(entryBlocks('/membership/benefits', docs)).toEqual([{ type: 'text', eyebrow: 'Fees', title: 'Fees', paragraphs: ['One.', 'Two.'] }]);
    expect(entryBlocks('/membership/join', docs)).toMatchObject([{ eyebrow: 'How to join', title: 'Steps' }]);
  });

  it('builds trail and destination cards, and ignores entries without a title or unknown pages', () => {
    expect(entryBlocks('/explore/trails', [doc('T', { mountain: 'Mt. X', region: 'Benguet', details: 'Easy' })])[0]).toMatchObject({ items: [{ tag: 'Benguet', title: 'Mt. X', description: 'Easy' }] });
    expect(entryBlocks('/explore/destinations', [doc('', { region: 'Bohol' })])).toEqual([]);
    expect(entryBlocks('/about/our-story', [doc('X', {})])).toEqual([]);
    expect(entryPageOf('/explore/trails')).toBe('trails');
    expect(entryPageOf('/about/our-story')).toBeNull();
  });

  it('carries an https poster onto the calendar event, and drops anything else', () => {
    const [block] = entryBlocks('/activities/calendar', [{ title: 'P', data: { date: '2026-12-05', poster: 'https://x.org/p.jpg' } }, { title: 'Q', data: { date: '2026-12-06', poster: 'javascript:x' } }]);
    const events = (block as { events: { title: string; poster?: string }[] }).events;
    expect(events.find((e) => e.title === 'P')?.poster).toBe('https://x.org/p.jpg');
    expect(events.find((e) => e.title === 'Q')?.poster).toBeUndefined();
  });

  it('links a calendar event to its entry, or to a new entry filled in from a sample', () => {
    expect(calendarEditLink({ entryId: 'e1', start: '2026-12-05', title: 'X' })).toBe('/account/content?edit=e1');
    expect(calendarEditLink({ start: '2026-12-12', end: '2026-12-13', title: 'Nasugbu Trilogy', detail: 'Members' }))
      .toBe('/account/content?new=calendar&title=Nasugbu+Trilogy&date=2026-12-12&endDate=2026-12-13&place=Members');
  });
});
