import { dateLabel, samplesLeft, withSampleEvents, entryBlocks, entryPageOf } from '../../src/frontend/data/entryBlocks';
import { eventDraft } from '../../src/frontend/data/eventDraft';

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
      { start: '2026-12-05', title: 'A', kind: 'Open Climb', detail: 'Tanay' },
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
    expect(entryBlocks('/media/stories', [doc('X', {})])).toEqual([]);
    expect(entryPageOf('/explore/trails')).toBe('trails');
    expect(entryPageOf('/media/stories')).toBeNull();
  });

  it('carries an https poster onto the calendar event, and drops anything else', () => {
    const [block] = entryBlocks('/activities/calendar', [{ title: 'P', data: { date: '2026-12-05', poster: 'https://x.org/p.jpg' } }, { title: 'Q', data: { date: '2026-12-06', poster: 'javascript:x' } }]);
    const events = (block as { events: { title: string; poster?: string }[] }).events;
    expect(events.find((e) => e.title === 'P')?.poster).toBe('https://x.org/p.jpg');
    expect(events.find((e) => e.title === 'Q')?.poster).toBeUndefined();
  });

  it('carries the training course onto the event and into a new entry made from a sample', () => {
    const [block] = entryBlocks('/activities/calendar', [{ title: 'BLS', data: { date: '2026-12-06', kind: 'training', course: 'first-aid' } }]);
    expect((block as { events: { course?: string }[] }).events[0].course).toBe('first-aid');
    expect(eventDraft({ start: '2026-12-06', title: 'BLS', kind: 'Training', course: 'first-aid' }).data).toEqual({ date: '2026-12-06', kind: 'training', course: 'first-aid', rosterId: '2026-12-06-bls' });
  });

  it('preserves an explicitly marked BMC Proper session through the calendar model', () => {
    const [block] = entryBlocks('/activities/calendar', [{ title: 'Proper', data: { date: '2026-12-06', kind: 'training', course: 'bmcm', bmcProper: '1', trainingRecordId: 'batch-1' } }]);
    const event = (block as { events: { start: string; title: string; kind: string; course?: string; bmcProper?: boolean; trainingRecordId?: string }[] }).events[0];
    expect(event.bmcProper).toBe(true);
    expect(eventDraft(event).data.bmcProper).toBe('1');
    expect(event.trainingRecordId).toBe('batch-1');
    expect(eventDraft(event).data.trainingRecordId).toBe('batch-1');
  });

  it('fills a new calendar entry from a sample event, known fields only', () => {
    expect(eventDraft({ start: '2026-12-12', end: '2026-12-13', title: 'Nasugbu Trilogy', detail: 'Members' }))
      .toEqual({ page: 'calendar', title: 'Nasugbu Trilogy', data: { date: '2026-12-12', endDate: '2026-12-13', place: 'Members', rosterId: '2026-12-12-nasugbu-trilogy' } });
  });

  it('keeps oversized sample event details so validation can report them instead of discarding them', () => {
    const title = 'T'.repeat(201);
    const details = 'D'.repeat(2001);
    const agenda = JSON.stringify([{ activity: 'A'.repeat(4000) }]);
    const draft = eventDraft({ start: '2026-12-12', title, details, agenda });
    expect(draft.title).toBe(title);
    expect(draft.data).toMatchObject({ details, agenda });
  });

  it('pre-fills a planned BMCM training hike with its sample plan and notes, keeping text already given', () => {
    const data = eventDraft({ start: '2027-04-03', title: 'First Major Training Hike', kind: 'Training', course: 'bmcm', hike: true, needs: 'Own list' }).data;
    expect(data).toMatchObject({ hike: '1', needs: 'Own list', expectations: expect.stringContaining('Come on time') });
    expect(JSON.parse(data.itinerary)[0]).toEqual({ day: 'Day 1', time: '', activity: 'Assembly and travel to the jump-off' });
  });

  it('maps a sample event type to its entry type', () => {
    expect(eventDraft({ start: '2026-10-31', title: 'Clean-up', kind: 'Conservation' }).data.kind).toBe('conservation');
    expect(eventDraft({ start: '2026-12-19', title: 'Party', kind: 'Organization' }).data.kind).toBe('event');
  });

  it('keeps sample events a published event does not stand for', () => {
    const samples = [{ start: '2026-10-10', title: 'Marami' }, { start: '2026-10-17', title: 'Orientation' }, { start: '2026-10-24', end: '2026-10-26', title: 'Kibungan' }];
    expect(samplesLeft(samples, [{ start: '2026-10-11', title: 'marami ', rosterId: '2026-10-10-marami' }, { start: '2026-10-24', end: '2026-10-26', title: 'Kibungan Cross Country' }]).map((e) => e.title)).toEqual(['Orientation', 'Kibungan']);
    const sample = [{ type: 'calendar' as const, title: 'Calendar of activities.', events: samples.map((e) => ({ ...e, kind: 'Climb' })) }];
    const live = [{ type: 'calendar' as const, title: 'Calendar of activities.', events: [{ start: '2026-10-12', title: 'Marami', kind: 'Open Climb', entryId: 'e1', rosterId: '2026-10-10-marami' }] }];
    const merged = withSampleEvents(live, sample)[0] as { events: { title: string; entryId?: string }[] };
    expect(merged.events.map((e) => `${e.title}${e.entryId ? '*' : ''}`)).toEqual(['Marami*', 'Orientation', 'Kibungan']);
  });

  it('does not hide unrelated events that share only a date or a title', () => {
    const samples = [{ start: '2026-10-10', title: 'Training' }, { start: '2026-10-17', title: 'Training' }];
    expect(samplesLeft(samples, [{ start: '2026-10-10', title: 'Meeting' }])).toEqual(samples);
    expect(samplesLeft(samples, [{ start: '2026-10-24', title: 'Training' }])).toEqual(samples);
  });

  it('does not conflate distinct owned rosters with the same title and date', () => {
    const samples = [{ start: '2026-10-10', title: 'Training', rosterId: '2026-10-10-a' }];
    expect(samplesLeft(samples, [{ start: '2026-10-10', title: 'Training', rosterId: '2026-10-10-b' }])).toEqual(samples);
  });

  it('hides a removed event and the sample it stands for', () => {
    const sample = [{ type: 'calendar' as const, title: 'C', events: [{ start: '2026-10-10', title: 'Marami', kind: 'Open Climb' }, { start: '2026-10-17', title: 'Orientation', kind: 'Training' }] }];
    const live = [{ type: 'calendar' as const, title: 'C', events: [{ start: '2026-10-10', title: 'Marami', kind: 'Open Climb', entryId: 'e1', removed: true }] }];
    expect((withSampleEvents(live, sample)[0] as { events: { title: string }[] }).events.map((e) => e.title)).toEqual(['Orientation']);
  });
});
