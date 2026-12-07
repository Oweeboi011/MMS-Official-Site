// Cloudflare Pages Function for /feed.xml: latest announcements as Atom, read live over Firestore REST.
// Firestore down → the deploy-time snapshot.json; both fail → an empty feed (never an error page).
import { announcementsFeed, FEED_SIZE } from '../src/frontend/lib/feed';
import { decodeQuery } from '../src/frontend/lib/firestoreRest';

const DOCS = 'https://firestore.googleapis.com/v1/projects/mms-official-site-513809/databases/openclimbs/documents';
type Rows = Parameters<typeof decodeQuery>[0];

interface Context { request: Request; env: { ASSETS?: { fetch: (r: Request | string) => Promise<Response> } } }

const QUERY = {
  structuredQuery: {
    from: [{ collectionId: 'announcements' }],
    where: { fieldFilter: { field: { fieldPath: 'published' }, op: 'EQUAL', value: { booleanValue: true } } },
    orderBy: [{ field: { fieldPath: 'publishedAt' }, direction: 'DESCENDING' }],
    limit: FEED_SIZE,
  },
};

async function live(): Promise<Rows | null> {
  const res = await fetch(`${DOCS}:runQuery`, { method: 'POST', body: JSON.stringify(QUERY), signal: AbortSignal.timeout(3000) }); // slow → snapshot
  return res.ok ? ((await res.json()) as Rows) : null;
}

async function snapshot({ request, env }: Context): Promise<Rows | null> {
  const res = await env.ASSETS?.fetch(new URL('/snapshot.json', request.url).toString());
  if (!res?.ok) return null;
  const rows = ((await res.json()) as { announcements?: Rows }).announcements;
  return Array.isArray(rows) ? rows : null;
}

export async function onRequestGet(context: Context): Promise<Response> {
  const rows = (await live().catch(() => null)) ?? (await snapshot(context).catch(() => null)) ?? [];
  const xml = announcementsFeed(decodeQuery(rows), new URL(context.request.url).origin);
  return new Response(xml, { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8', 'Cache-Control': 'public, max-age=900' } });
}
