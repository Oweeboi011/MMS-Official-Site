import { cleanData, entryActions, entrySummary, toEntry, validateEntry } from '../../src/frontend/data/contentEntries';

describe('validateEntry', () => {
  it('needs a title and the page’s required fields', () => {
    expect(validateEntry('calendar', '', { date: '2026-12-05' })).toBe('Add a title.');
    expect(validateEntry('calendar', 'Pulag', {})).toBe('Date is required.');
    expect(validateEntry('calendar', 'Pulag', { date: '2026-12-05' })).toBe('');
    expect(validateEntry('membership', 'Fees', { section: 'fees' })).toBe('Text is required.');
  });

  it('only accepts https links and limits length', () => {
    expect(validateEntry('media', 'Album', { kind: 'album', url: 'x.com/album' })).toMatch(/https/);
    expect(validateEntry('media', 'Album', { kind: 'album', url: 'https://x.com' })).toBe('');
    expect(validateEntry('trails', 'T', { mountain: 'x'.repeat(201) })).toMatch(/too long/);
    expect(validateEntry('calendar', 'x'.repeat(201), { date: '2026-12-05' })).toMatch(/title is too long/);
  });
});

describe('entryActions', () => {
  const none = { mine: false, canReview: false, canPublish: false };
  it('lets reviewers act on anything', () => {
    expect(entryActions('pending', { ...none, canReview: true })).toEqual({ edit: true, publish: true, reject: true, unpublish: false, remove: true });
    expect(entryActions('published', { ...none, canReview: true })).toMatchObject({ edit: true, unpublish: true, remove: true });
  });
  it('lets a submitter manage their own entry, publishing only with the right', () => {
    expect(entryActions('draft', { mine: true, canReview: false, canPublish: false })).toEqual({ edit: false, publish: false, reject: false, unpublish: false, remove: true });
    expect(entryActions('draft', { mine: true, canReview: false, canPublish: true }).publish).toBe(true);
    expect(entryActions('published', { mine: true, canReview: false, canPublish: true })).toMatchObject({ edit: true, unpublish: true, remove: false });
  });
  it('gives others nothing', () => {
    expect(entryActions('pending', none)).toEqual({ edit: false, publish: false, reject: false, unpublish: false, remove: false });
  });
});

describe('cleanData', () => {
  it('keeps only the page’s fields, trimmed, without blanks', () => {
    expect(cleanData('calendar', { date: ' 2026-12-05 ', place: '  ', junk: 'x' })).toEqual({ date: '2026-12-05' });
  });
});

describe('toEntry', () => {
  it('reads a stored doc and falls back to a draft for an unknown status', () => {
    const e = toEntry('e1', { page: 'media', title: 'T', status: 'weird', data: { url: 'https://x.com', n: 5 }, submittedBy: 'u1', updatedAt: { toMillis: () => 9 } });
    expect(e).toMatchObject({ id: 'e1', page: 'media', status: 'draft', data: { url: 'https://x.com', n: '' }, submittedBy: 'u1', updatedAt: 9 });
    expect(entrySummary(e)).toBe('https://x.com');
  });

  it('accepts an https poster on a calendar entry and rejects others', () => {
    expect(validateEntry('calendar', 'Climb', { date: '2026-12-05', poster: 'https://firebasestorage.googleapis.com/p.jpg' })).toBe('');
    expect(validateEntry('calendar', 'Climb', { date: '2026-12-05', poster: 'x.org/p.jpg' })).toBe('Poster must start with https://');
    expect(validateEntry('calendar', 'Climb', { date: '2026-12-05', poster: 'https://www.facebook.com/photo/?fbid=1' })).toMatch(/Facebook page, not an image/);
    expect(validateEntry('calendar', 'Climb', { date: '2026-12-05', poster: 'https://scontent.fmnl4-1.fna.fbcdn.net/v/t39/p.jpg?oe=1' })).toMatch(/stop working/);
  });
});

describe('training hikes', () => {
  it('only keeps the BMC Proper marker on a BMCM training session', () => {
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'training', course: 'bmcm', bmcProper: '1' }))
      .toMatchObject({ bmcProper: '1' });
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'training', course: 'first-aid', bmcProper: '1' }))
      .not.toHaveProperty('bmcProper');
  });

  it('keeps a training record link only for a course session', () => {
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'training', course: 'amc', trainingRecordId: 'batch-1' }))
      .toMatchObject({ trainingRecordId: 'batch-1' });
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'event', trainingRecordId: 'batch-1' }))
      .not.toHaveProperty('trainingRecordId');
  });

  it('keeps officers and hike details for an event tagged with a training course', () => {
    const officers = '[{"role":"Training officer","name":"Ana","uid":"ana"}]';
    const itinerary = '[{"day":"Day 1","activity":"Trail walk"}]';
    expect(cleanData('calendar', { date: '2026-12-06', course: 'first-aid', hike: '1', officers, itinerary }))
      .toMatchObject({ hike: '1', officers, itinerary });
  });

  it('keeps officers for training sessions without a hike', () => {
    const rows = '[{"role":"Training officer","name":"Ana","uid":"ana"}]';
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'training', officers: rows })).toMatchObject({ officers: rows });
  });
  it('keeps officers and itinerary only for a training marked as a hike', () => {
    const rows = '[{"role":"Training officer","name":"Ana"}]';
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'training', hike: '1', officers: rows })).toMatchObject({ hike: '1', officers: rows });
    expect(cleanData('calendar', { date: '2026-12-06', kind: 'event', hike: '1', officers: rows })).toEqual({ date: '2026-12-06', kind: 'event' });
  });
});
