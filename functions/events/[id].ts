// Cloudflare Pages Function for /events/:id: link previews with the event's own title, details and poster.
// Same approach as climbs/[id].ts: same HTML for everyone; any failure serves the plain app shell.
import { isEventPage } from '../../src/frontend/data/eventPaths';
import { eventMetaBlock, withMeta } from '../../src/frontend/lib/climbMeta';
import { decodeQuery, runQueryBody, type Doc } from '../../src/frontend/lib/firestoreRest';

const DOCS = 'https://firestore.googleapis.com/v1/projects/mms-official-site-513809/databases/openclimbs/documents';
const { structuredQuery } = runQueryBody('contentEntries', {
  where: [{ field: 'page', op: 'EQUAL', value: 'calendar' }, { field: 'status', op: 'EQUAL', value: 'published' }], limit: 500,
});
const FIELDS = ['title', 'data.date', 'data.course', 'data.rosterId', 'data.removed', 'data.place', 'data.details', 'data.poster'];
const QUERY = JSON.stringify({ structuredQuery: { ...structuredQuery, select: { fields: FIELDS.map((fieldPath) => ({ fieldPath })) } } });

// One Firestore read of the calendar per 5 minutes and Cloudflare location, however many people open a shared link.
async function published(origin: string): Promise<Doc[]> {
  const store = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = `${origin}/__calendar-previews`;
  const hit = await store?.match(key);
  const res = hit ?? await fetch(`${DOCS}:runQuery`, { method: 'POST', body: QUERY, signal: AbortSignal.timeout(3000) }); // slow → plain shell
  if (!res.ok) return [];
  const body = await res.text();
  if (!hit) await store?.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=300' } }));
  return decodeQuery(JSON.parse(body) as Parameters<typeof decodeQuery>[0]);
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function isAt(entry: Doc, id: string): boolean {
  const d = (entry.data ?? {}) as Doc;
  if (d.removed === '1' || !str(d.date)) return false;
  return isEventPage({ start: str(d.date), title: str(entry.title), kind: '', course: str(d.course), rosterId: str(d.rosterId), entryId: str(entry.id) }, id);
}

interface Context { request: Request; params: Record<string, string | string[] | undefined>; next: () => Promise<Response> }

export async function onRequestGet({ request, params, next }: Context): Promise<Response> {
  const page = await next();
  const id = typeof params.id === 'string' ? params.id : '';
  if (!/^[\w-]{1,200}$/.test(id) || !page.ok || !page.headers.get('content-type')?.includes('text/html')) return page;
  try {
    const url = new URL(request.url);
    const entry = (await published(url.origin)).find((e) => isAt(e, id));
    if (!entry) return page;
    const headers = new Headers(page.headers);
    const html = withMeta(await page.clone().text(), eventMetaBlock(entry, `${url.origin}${url.pathname}`, url.origin));
    headers.delete('content-length');
    headers.set('Cache-Control', 'public, max-age=300');
    return new Response(html, { status: page.status, headers });
  } catch {
    return page;
  }
}
