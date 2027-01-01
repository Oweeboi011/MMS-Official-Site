import { readFileSync } from 'node:fs';
import { onRequestGet } from '../../functions/events/[id]';

const shell = readFileSync('index.html', 'utf8');
const fields = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }]));
const row = (id: string, title: string, data: Record<string, string>) =>
  ({ document: { name: `p/contentEntries/${id}`, fields: { title: { stringValue: title }, data: { mapValue: { fields: fields(data) } } } } });
const rows = [
  row('old', 'Orientation', { date: '2099-01-03', course: 'bmcm', removed: '1', details: 'Removed one' }),
  row('AbC1', 'Orientation "A"', { date: '2099-01-03', course: 'bmcm', place: 'Manila', poster: 'https://img.test/p.jpg', details: '**First** session' }),
  row('New2', 'Clean-up', { date: '2099-02-01', rosterId: 'event--new2' }),
];

async function preview(id: string, reply: () => Promise<Response> = async () => new Response(JSON.stringify(rows))) {
  vi.stubGlobal('fetch', vi.fn(reply));
  const next = async () => new Response(shell, { headers: { 'content-type': 'text/html' } });
  return (await onRequestGet({ request: new Request(`https://mms.test/events/${id}`), params: { id }, next })).text();
}

describe('event link previews', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the event’s title, place, details and poster, skipping a removed one at the same address', async () => {
    const html = await preview('2099-01-03-m--orientation-a');
    expect(html).toContain('<title>Orientation &quot;A&quot; | MMS</title>');
    expect(html).toContain('content="Jan 3, 2099 · Manila. First session"');
    expect(html).toContain('<meta property="og:image" content="https://img.test/p.jpg" />');
    expect(html).toContain('<div id="root">');
  });

  it('finds an event by its entry id and uses the MMS picture without a poster', async () => {
    const html = await preview('clean-up--new2');
    expect(html).toContain('<title>Clean-up | MMS</title>');
    expect(html).toContain('content="https://mms.test/images/hero-pulag-sunrise.webp"');
  });

  it('reads the calendar once while the cached copy is fresh', async () => {
    const kept = new Map<string, Response>();
    vi.stubGlobal('caches', { default: { match: async (k: string) => kept.get(k)?.clone(), put: async (k: string, r: Response) => void kept.set(k, r) } });
    await preview('clean-up--new2');
    expect(await preview('clean-up--new2', async () => { throw new Error('asked again'); })).toContain('<title>Clean-up | MMS</title>');
  });

  it('serves the plain page for removed or unknown events, bad ids and failures', async () => {
    expect(await preview('2099-01-03-m--orientation')).toBe(shell);
    expect(await preview('nope')).toBe(shell);
    expect(await preview('../x')).toBe(shell);
    expect(await preview('clean-up--new2', async () => { throw new Error('down'); })).toBe(shell);
  });
});
