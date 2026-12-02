import { onRequestGet } from '../../functions/feed.xml';
import { announcementsFeed } from '../../src/frontend/lib/feed';

const row = (id: string, title: string) => ({ document: { name: `x/announcements/${id}`, fields: { title: { stringValue: title }, summary: { stringValue: 'S & more' }, category: { stringValue: 'Climbs' }, published: { booleanValue: true }, publishedAt: { timestampValue: '2026-12-01T00:00:00Z' } } } });
const assets = (body: unknown) => ({ fetch: vi.fn(async () => new Response(JSON.stringify(body))) });

describe('announcements feed', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('escapes officer text and links entries to the news page', () => {
    const xml = announcementsFeed([{ id: 'a1', title: 'Pulag <b>', summary: 'S & more', publishedAt: new Date('2026-12-01T00:00:00Z') }], 'https://mms.test');
    expect(xml).toContain('<title>Pulag &lt;b&gt;</title>');
    expect(xml).toContain('<summary>S &amp; more</summary>');
    expect(xml).toContain('<id>https://mms.test/media/news#a1</id>');
    expect(xml).toContain('<updated>2026-12-01T00:00:00.000Z</updated>');
  });

  it('reads Firestore live, else the snapshot, else serves an empty feed', async () => {
    const call = (env: object) => onRequestGet({ request: new Request('https://mms.test/feed.xml'), env });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([row('l1', 'Live')]))));
    expect(await (await call({})).text()).toContain('<title>Live</title>');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const res = await call({ ASSETS: assets({ announcements: [row('s1', 'Snap')] }) });
    expect(res.headers.get('content-type')).toContain('application/atom+xml');
    expect(await res.text()).toContain('<title>Snap</title>');
    expect(await (await call({})).text()).not.toContain('<entry>');
  });
});
