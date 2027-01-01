import { readFileSync } from 'node:fs';
import { onRequestGet } from '../../functions/climbs/[id]';
import { climbEventJsonLd, climbMetaBlock, escapeAttr, truncate, withMeta } from '../../src/frontend/lib/climbMeta';

const shell = readFileSync('index.html', 'utf8');
const climbDoc = { fields: { title: { stringValue: 'Mt. "Pulag" <b>' }, type: { stringValue: 'major' }, location: { stringValue: 'Benguet' }, dateLabel: { stringValue: 'Dec 5-7' }, trailImages: { arrayValue: { values: [{ stringValue: 'https://img.example/p.jpg' }] } } } };

function call(id: string, firestore: Response | Error) {
  vi.stubGlobal('fetch', vi.fn(async () => {
    if (firestore instanceof Error) throw firestore;
    return firestore;
  }));
  const next = async () => new Response(shell, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  return onRequestGet({ request: new Request(`https://mms.test/climbs/${id}`), params: { id }, next });
}

describe('climb link previews', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('escapes officer-typed text and cuts long descriptions at a word', () => {
    expect(escapeAttr(`a"b<c>&'`)).toBe('a&quot;b&lt;c&gt;&amp;&#39;');
    expect(truncate('word '.repeat(60))).toMatch(/word…$/);
    expect(truncate('short')).toBe('short');
  });

  it('builds title, description and image from the climb', () => {
    const block = climbMetaBlock({ title: 'Tarak Ridge', type: 'minor', location: 'Bataan', elevation: 1130 }, 'https://mms.test/climbs/x', 'https://mms.test');
    expect(block).toContain('<title>Tarak Ridge | MMS Open Climbs</title>');
    expect(block).toContain('content="Minor climb · Bataan · 1130 MASL"');
    expect(block).toContain('content="https://mms.test/images/hero-pulag-sunrise.webp"');
  });

  it('adds a schema.org Event only for dated, public climbs, with officer text unable to close the script', () => {
    const climb = { title: 'Tarak </script>', location: 'Bataan', startDate: '2026-12-05', endDate: '2026-12-06', cancellationStatus: 'postponed' };
    const tag = climbEventJsonLd(climb, 'https://mms.test/climbs/x', 'https://mms.test');
    const close = '</script>';
    expect(tag.split(close)).toHaveLength(2); // one closing tag: the officer's '</script>' was escaped
    expect(tag.endsWith(close)).toBe(true);
    const event = JSON.parse(tag.slice(tag.indexOf('>') + 1, -close.length));
    expect(event).toMatchObject({ '@type': 'Event', name: 'Tarak </script>', startDate: '2026-12-05', endDate: '2026-12-06', eventStatus: 'https://schema.org/EventPostponed' });
    expect(climbEventJsonLd({ title: 'No date' }, 'u', 'o')).toBe('');
    expect(climbEventJsonLd({ ...climb, status: 'draft' }, 'u', 'o')).toBe('');
  });

  it('leaves an unmarked shell alone', () => {
    expect(withMeta('<head></head>', 'x')).toBe('<head></head>');
  });

  it('serves the shell with the climb tags swapped in', async () => {
    const html = await (await call('abc123', new Response(JSON.stringify(climbDoc)))).text();
    expect(html).toContain('<title>Mt. &quot;Pulag&quot; &lt;b&gt; · Dec 5-7 | MMS Open Climbs</title>');
    expect(html).toContain('<meta property="og:image" content="https://img.example/p.jpg" />');
    expect(html).not.toContain('Guests welcome.');
    expect(html).toContain('<div id="root">');
  });

  it('finds the climb at a readable address', async () => {
    const list = { documents: [{ name: 'projects/p/databases/d/documents/climbs/abc123', fields: { title: { stringValue: 'Mt. Pulag' }, startDate: { timestampValue: '2026-11-20T00:00:00Z' } } }] };
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { asked.push(url); return new Response(JSON.stringify(url.includes('?') ? list : climbDoc)); }));
    const next = async () => new Response(shell, { headers: { 'content-type': 'text/html' } });
    const page = await onRequestGet({ request: new Request('https://mms.test/climbs/mt-pulag-2026'), params: { id: 'mt-pulag-2026' }, next });
    expect(asked[1]).toMatch(/\/climbs\/abc123$/);
    expect(await page.text()).toContain('https://mms.test/climbs/mt-pulag-2026');
  });

  it('falls back to the plain shell on a bad id, missing climb or network error', async () => {
    for (const res of [await call('../users', new Response('{}')), await call('nope', new Response('', { status: 404 })), await call('abc', new Error('down'))]) {
      expect(await res.text()).toBe(shell);
    }
  });
});
