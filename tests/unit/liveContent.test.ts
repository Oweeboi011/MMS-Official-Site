import { decodeFields, decodeQuery, runQueryBody } from '../../src/frontend/lib/firestoreRest';
import { currentExecom, leadershipBlocks, leadershipPath, storiesBlocks, storiesPath, toAnnouncement, toSettings, toSurveys } from '../../src/frontend/data/liveContent';
import { leadershipTermStatus } from '../../src/frontend/data/leadershipRoles';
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
  it.each([
    ['2026', true, 'current'],
    ['2024–2026', true, 'current'],
    ['2026 - 2028', true, 'current'],
    ['2025', true, 'past'],
    ['2027–2029', true, 'future'],
    ['2025–2027', false, 'past'],
    ['', true, 'current'],
    ['Founding term', false, 'past'],
  ] as const)('uses the Manila year and saved status for term %s (current flag %s)', (term, current, expected) => {
    expect(leadershipTermStatus(term, current, 2026)).toBe(expected);
  });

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

  it('puts live officers into the leadership page, past ones by the year their term ended', () => {
    const docs = [
      { body: 'execom', role: 'Vice President', name: 'B', current: true, order: 2 },
      { body: 'execom', role: 'President', name: 'A', current: true, order: 1, photo: 'https://x/a' },
      { body: 'bot', role: 'Trustee', name: 'Older', uid: 'old-trustee', current: false, term: '2016–2018', order: 1 },
      { body: 'execom', role: 'President', name: 'Old', current: false, term: '2018–2020', order: 1 },
    ];
    expect(subpageContent[leadershipPath]).toBeDefined(); // a route rename must not silently turn live officers off
    const blocks = leadershipBlocks(subpageContent[leadershipPath], docs);
    const execom = blocks.find((b) => b.eyebrow === 'Executive Committee');
    expect(execom?.type === 'people' && execom.items).toEqual([{ role: 'President', name: 'A', photo: 'https://x/a' }, { role: 'Vice President', name: 'B' }]);
    // No live TComm yet: left out, never filled with sample names.
    expect(blocks.find((b) => b.eyebrow === 'Training Committee')).toBeUndefined();
    expect(blocks.slice(-2)).toEqual([
      { type: 'people', title: 'Past leaders, 2020', items: [{ role: 'President', name: 'Old', note: 'ExeCom · 2018–2020' }] },
      { type: 'people', title: 'Past leaders, 2018', items: [{ role: 'Trustee', name: 'Older', uid: 'old-trustee', note: 'BOT · 2016–2018' }] },
    ]);
  });

  it('keeps batch officers off the public Leadership page (profiles only)', () => {
    const blocks = leadershipBlocks(subpageContent[leadershipPath], [{ body: 'batch', role: 'BC', name: 'Bea', current: true, order: 1, batch: '2025' }]);
    expect(JSON.stringify(blocks)).not.toContain('Bea');
  });

  it('lists live appointed officers (auditor, tribe reps) in their own group', () => {
    const blocks = leadershipBlocks(subpageContent[leadershipPath], [{ body: 'appointed', role: 'Financial Auditor', name: 'M', current: true, order: 1 }]);
    const appointed = blocks.find((b) => b.eyebrow === 'Appointed officers');
    expect(appointed?.type === 'people' && appointed.items).toEqual([{ role: 'Financial Auditor', name: 'M' }]);
  });

  it('orders known leadership roles by hierarchy and leaves custom roles in their existing order', () => {
    const docs = [
      { body: 'execom', role: 'PRO', name: 'PRO', current: true, order: 0 },
      { body: 'execom', role: 'Custom B', name: 'B', current: true, order: 7 },
      { body: 'execom', role: 'Treasurer', name: 'Treasurer', current: true, order: 1 },
      { body: 'execom', role: 'VICE-PRESIDENT', name: 'VP', current: true, order: 8 },
      { body: 'execom', role: 'Secretary', name: 'Secretary', current: true, order: 2 },
      { body: 'execom', role: 'President', name: 'President', current: true, order: 9 },
      { body: 'execom', role: 'Custom A', name: 'A', current: true, order: 6 },
      { body: 'tcomm', role: 'TFO', name: 'TFO', current: true, order: 1 },
      { body: 'tcomm', role: 'Training Committee Chairman (TCC)', name: 'TCC', current: true, order: 3 },
      { body: 'tcomm', role: 'Assistant Training Committee Chairman', name: 'ATCC', current: true, order: 2 },
      { body: 'bot', role: 'Trustee B', name: 'BOT B', current: true, order: 2 },
      { body: 'bot', role: 'Trustee A', name: 'BOT A', current: true, order: 1 },
    ];
    const blocks = leadershipBlocks(subpageContent[leadershipPath], docs);
    const names = (eyebrow: string) => {
      const block = blocks.find((b) => b.eyebrow === eyebrow);
      return block?.type === 'people' ? block.items.map((item) => item.name) : [];
    };
    expect(names('Executive Committee')).toEqual(['President', 'VP', 'Secretary', 'Treasurer', 'PRO', 'A', 'B']);
    expect(currentExecom(docs).map((officer) => officer.name)).toEqual(names('Executive Committee'));
    expect(names('Training Committee')).toEqual(['TCC', 'ATCC', 'TFO']);
    expect(names('Board of Trustees')).toEqual(['BOT A', 'BOT B']);
  });

  it('shows full titles for abbreviated ExeCom and TCom roles', () => {
    const docs = [
      { body: 'execom', role: 'PRO', name: 'A', current: true, order: 0 },
      { body: 'tcomm', role: 'ATCC', name: 'B', current: true, order: 0 },
      { body: 'tcomm', role: 'TFO', name: 'C', current: true, order: 0 },
    ];
    const blocks = leadershipBlocks(subpageContent[leadershipPath], docs);
    const titles = (eyebrow: string) => {
      const block = blocks.find((b) => b.eyebrow === eyebrow);
      return block?.type === 'people' ? block.items.map((item) => item.role) : [];
    };
    expect(titles('Executive Committee')).toEqual(['Public Relations Officer (PRO)']);
    expect(titles('Training Committee')).toEqual(['Assistant Training Committee Chairman (ATCC)', 'Training Finance Officer (TFO)']);
  });

  it('shows past training leaders in the archive even without current leaders', () => {
    const blocks = leadershipBlocks(subpageContent[leadershipPath], [
      { body: 'tcomm', role: 'TFO', name: 'Former', current: false, term: '2024', order: 0 },
    ]);
    expect(blocks).toEqual([{
      type: 'people', title: 'Past leaders, 2024',
      items: [{ role: 'Training Finance Officer (TFO)', name: 'Former', note: 'TCom · 2024' }],
    }]);
  });

  it('puts committees in order within a year, and unknown end years last', () => {
    const past = (body: string, name: string, term: string) => ({ body, role: 'X', name, current: false, term, order: 0 });
    const blocks = leadershipBlocks([], [past('bot', 'Bea', '2024-2025'), past('tcomm', 'Tom', '2025'), past('execom', 'Eve', '2024-25'), past('execom', 'Nia', ''), past('tcomm', 'Cut', '2020–2099')]);
    // Cut left early: the year they left isn't saved, so no year is claimed.
    expect(blocks.map((b) => [b.title, b.type === 'people' && b.items.map((p) => p.name)])).toEqual([['Past leaders, 2025', ['Eve', 'Tom', 'Bea']], ['Past leaders', ['Nia', 'Cut']]]);
  });

  it.each([['Jan 2020 – Dec 2021', ', 2021'], ['2020 to 2021', ', 2021'], ['2018–2019, 2021–22', ', 2022'], ['2021 (elected 2020)', ', 2021'], ['Jan 2025 – Dec 2099', '']])('reads the latest year of a term typed as "%s"', (term, year) => {
    const [block] = leadershipBlocks([], [{ body: 'bot', role: 'Trustee', name: 'A', current: false, term, order: 0 }]);
    expect(block.title).toBe(`Past leaders${year}`);
  });

  it('carries an officer photo but ignores the stale Leadership batch (the account owns batch)', () => {
    const docs = [{ body: 'execom', role: 'President', name: 'A', current: true, order: 1, photo: '/images/a.webp', batch: 'BMC 2015' }, { body: 'execom', role: 'VP', name: 'B', current: true, order: 2, uid: 'u2' }];
    const execom = leadershipBlocks(subpageContent[leadershipPath], docs).find((b) => b.eyebrow === 'Executive Committee');
    expect(execom?.type === 'people' && execom.items).toEqual([{ role: 'President', name: 'A', photo: '/images/a.webp' }, { role: 'Vice President', name: 'B', uid: 'u2' }]);
  });
});

describe('stories with approved reviews', () => {
  it('replaces the sample testimonials with live reviews and keeps the other blocks', () => {
    const blocks = storiesBlocks(subpageContent[storiesPath], [{ quote: 'Great climb', name: 'Ana', climbTitle: 'Mt. Pulag' }, { quote: '', name: 'Skip' }]);
    const quotes = blocks.find((b) => b.type === 'quotes');
    expect(quotes && 'items' in quotes ? quotes.items : []).toEqual([{ quote: 'Great climb', name: 'Ana', meta: 'Mt. Pulag' }]);
    expect(blocks.some((b) => b.type === 'text')).toBe(true);
  });
});
