import { decodeFields, decodeQuery, runQueryBody } from '../../src/frontend/lib/firestoreRest';
import { leadershipBlocks, leadershipPath, storiesBlocks, storiesPath, toAnnouncement, toSettings, toSurveys } from '../../src/frontend/data/liveContent';
import { subpageContent } from '../../src/frontend/data/subpages';

describe('Firestore REST decoding', () => {
  it('turns typed REST values into plain values', () => {
    const doc = decodeFields({
      title: { stringValue: 'Hi' },
      order: { integerValue: '3' },
      published: { booleanValue: true },
      publishedAt: { timestampValue: '2026-11-08T16:30:00Z' },
      socials: { mapValue: { fields: { facebook: { stringValue: 'https://fb.com/mms' } } } },
      tags: { arrayValue: { values: [{ stringValue: 'a' }] } },
      empty: { arrayValue: {} },
      gone: { nullValue: null },
    });
    expect(doc).toEqual({
      title: 'Hi', order: 3, published: true, publishedAt: new Date('2026-11-08T16:30:00Z'),
      socials: { facebook: 'https://fb.com/mms' }, tags: ['a'], empty: [], gone: null,
    });
  });

  it('builds a filtered, ordered query and skips the no-match row', () => {
    expect(runQueryBody('announcements', { where: [{ field: 'published', op: 'EQUAL', value: true }], orderBy: { field: 'publishedAt', desc: true }, limit: 5 })).toEqual({
      structuredQuery: {
        from: [{ collectionId: 'announcements' }],
        where: { fieldFilter: { field: { fieldPath: 'published' }, op: 'EQUAL', value: { booleanValue: true } } },
        orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }],
        limit: 5,
      },
    });
    expect(runQueryBody('surveys', { limit: 2 }).structuredQuery).toEqual({ from: [{ collectionId: 'surveys' }], limit: 2 });
    expect(decodeQuery([{ document: { fields: { a: { stringValue: 'x' } } } }, {}])).toEqual([{ a: 'x' }]);
    expect(decodeQuery([{ document: { name: 'projects/p/databases/d/documents/climbs/abc', fields: {} } }])).toEqual([{ id: 'abc' }]);
  });

  it('ANDs several filters (a date range)', () => {
    const from = new Date('2025-12-31T16:00:00Z');
    const where = runQueryBody('climbs', { where: [{ field: 'startDate', op: 'GREATER_THAN_OR_EQUAL', value: from }, { field: 'startDate', op: 'LESS_THAN', value: from }], orderBy: { field: 'startDate' }, limit: 1 }).structuredQuery;
    expect(where.where).toEqual({ compositeFilter: { op: 'AND', filters: [
      { fieldFilter: { field: { fieldPath: 'startDate' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: '2025-12-31T16:00:00.000Z' } } },
      { fieldFilter: { field: { fieldPath: 'startDate' }, op: 'LESS_THAN', value: { timestampValue: '2025-12-31T16:00:00.000Z' } } },
    ] } });
    expect(where.orderBy).toEqual([{ field: { fieldPath: 'startDate' }, direction: 'ASCENDING' }]);
  });
});

describe('live content mapping', () => {
  it('dates announcements in Manila time', () => {
    // 16:30 UTC on Nov 8 is already Nov 9 in Manila.
    const a = toAnnouncement({ title: 'T', summary: 'S', category: 'Organization', publishedAt: new Date('2026-11-08T16:30:00Z') });
    expect(a).toEqual({ date: 'Nov 9, 2026', category: 'Organization', title: 'T', summary: 'S' });
  });

  it('defaults a survey without a form to "coming soon" and lists open ones first', () => {
    const now = new Date('2026-11-09T12:00:00');
    const list = toSurveys([{ title: 'A', status: 'Closed' }, { title: 'B', status: 'Open', closes: 'Oct 1, 2026' }, { title: 'Q', audience: 'Everyone', status: 'Open' }], now);
    expect(list.map((s) => s.title)).toEqual(['Q', 'A', 'B']); // B is past its close date
    expect(list[0]).toMatchObject({ formUrl: undefined, closes: undefined, status: 'Open' });
  });

  it('a saved settings doc wins, blanks included', () => {
    const s = toSettings({ motto: 'M', socials: { facebook: 'https://fb.com/mms', tiktok: '' } });
    expect(s.previewNotice).toBe('');
    expect(s.contactPhone).toBe('');
    expect(s.socials).toEqual([{ label: 'Facebook', href: 'https://fb.com/mms' }]);
  });

  it('puts live officers into the leadership page, past ones newest term first', () => {
    const docs = [
      { body: 'execom', role: 'Vice President', name: 'B', current: true, order: 2 },
      { body: 'execom', role: 'President', name: 'A', current: true, order: 1, photo: 'https://x/a' },
      { body: 'execom', role: 'President', name: 'Old', current: false, term: '2018–2020', order: 1 },
      { body: 'bot', role: 'Trustee', name: 'Older', current: false, term: '2016–2018', order: 1 },
    ];
    expect(subpageContent[leadershipPath]).toBeDefined(); // a route rename must not silently turn live officers off
    const blocks = leadershipBlocks(subpageContent[leadershipPath], docs);
    const execom = blocks.find((b) => b.eyebrow === 'Executive Committee');
    expect(execom?.type === 'people' && execom.items).toEqual([{ role: 'President', name: 'A', photo: 'https://x/a' }, { role: 'Vice President', name: 'B' }]);
    // No live TComm yet: left out, never filled with sample names.
    expect(blocks.find((b) => b.eyebrow === 'Training Committee')).toBeUndefined();
    const past = blocks.find((b) => b.eyebrow === 'Past officers');
    expect(past?.type === 'table' && past.rows).toEqual([['2018–2020', 'Execom', 'President', 'Old'], ['2016–2018', 'BOT', 'Trustee', 'Older']]);
  });

  it('lists live appointed officers (auditor, tribe reps) in their own group', () => {
    const blocks = leadershipBlocks(subpageContent[leadershipPath], [{ body: 'appointed', role: 'Financial Auditor', name: 'M', current: true, order: 1 }]);
    const appointed = blocks.find((b) => b.eyebrow === 'Appointed officers');
    expect(appointed?.type === 'people' && appointed.items).toEqual([{ role: 'Financial Auditor', name: 'M' }]);
  });

  it('carries an officer photo and batch when entered', () => {
    const docs = [{ body: 'execom', role: 'President', name: 'A', current: true, order: 1, photo: '/images/a.webp', batch: 'BMC 2015' }, { body: 'execom', role: 'VP', name: 'B', current: true, order: 2, uid: 'u2' }];
    const execom = leadershipBlocks(subpageContent[leadershipPath], docs).find((b) => b.eyebrow === 'Executive Committee');
    expect(execom?.type === 'people' && execom.items).toEqual([{ role: 'President', name: 'A', photo: '/images/a.webp', batch: 'BMC 2015' }, { role: 'VP', name: 'B', uid: 'u2' }]);
  });
});

describe('stories with approved reviews', () => {
  it('replaces the sample testimonials with live reviews and keeps the other blocks', () => {
    const blocks = storiesBlocks(subpageContent[storiesPath], [{ quote: 'Great climb', name: 'Ana', climbTitle: 'Mt. Pulag' }, { quote: '', name: 'Skip' }]);
    const quotes = blocks.find((b) => b.type === 'quotes');
    expect(quotes && 'items' in quotes ? quotes.items : []).toEqual([{ quote: 'Great climb', name: 'Ana', meta: 'Mt. Pulag' }]);
    expect(blocks.some((b) => b.type === 'cards')).toBe(true);
  });
});
