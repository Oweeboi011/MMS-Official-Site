// Public reads of site content (item 22): Firestore REST + API key, rules allow them signed out. Any failure → null → sample content.
import { decodeFields, decodeQuery, runQueryBody, type Doc, type Filter, type QueryOptions } from '../lib/firestoreRest';
import { asset } from '../lib/asset';
import { climbAddresses, climbIdAt, isAddress } from '../lib/climbAddress';
import { manilaYearStart } from '../lib/manila';
import { noteRead, retryReads } from './readStatus';

import { DATABASE_ID, FIRESTORE_EMULATOR, firebaseConfig, firebaseConfigured, useEmulators } from './firebaseEnv';

const { apiKey, projectId } = firebaseConfig;
const host = useEmulators ? `http://${FIRESTORE_EMULATOR.host}:${FIRESTORE_EMULATOR.port}` : 'https://firestore.googleapis.com';
const base = `${host}/v1/projects/${projectId}/databases/${DATABASE_ID}/documents`;
const TIMEOUT_MS = 5000;

export const publicReadsEnabled = firebaseConfigured;

// 404 (no doc yet) → null. Other HTTP errors, network errors and timeouts throw. text/plain body: no CORS preflight.
async function request(path: string, init?: RequestInit): Promise<unknown> {
  if (!publicReadsEnabled) return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${path}?key=${apiKey}`, { ...init, signal: abort.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Firestore ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// One read per collection per page load (free-tier reads). A failed read resolves undefined (nothing shown, never
// sample text over real data), is retried by the next page, and raises the "Try again" notice (readStatus).
const cache = new Map<string, Promise<unknown>>();
function once<T>(id: string, load: () => Promise<T | null>): Promise<T | null | undefined> {
  if (!cache.has(id)) {
    cache.set(id, load().then((v) => { noteRead(id, true); return v; }, async () => {
      cache.delete(id);
      const copy = await fromSnapshot(id); // R5c: last good deploy-time copy, else undefined
      noteRead(id, copy !== undefined);
      return copy as T | null | undefined;
    }));
  }
  return cache.get(id) as Promise<T | null | undefined>;
}

// Admin saved or deleted something: the next page shows it without a reload.
export const forgetPublicData = () => cache.clear();

function publicClimb(climb: Doc): Doc {
  if (climb.type === 'training') delete climb.fees;
  return climb;
}

async function query(collection: string, options: QueryOptions): Promise<Doc[] | null> {
  const rows = await request(':runQuery', { method: 'POST', body: JSON.stringify(runQueryBody(collection, options)) });
  if (!Array.isArray(rows)) return null;
  const docs = decodeQuery(rows);
  if (collection === 'climbs') return docs.map(publicClimb);
  if (collection === 'contentEntries') for (const { page, data } of docs) {
    if (page === 'calendar' && data && typeof data === 'object') Reflect.deleteProperty(data, 'fees');
  }
  return docs;
}

// Published page data (contentEntries, ADR 0010): one read per page. Rules allow a list only when it asks for published.
const readEntries = (page: string) => query('contentEntries', { where: [{ field: 'page', op: 'EQUAL', value: page }, { field: 'status', op: 'EQUAL', value: 'published' }], limit: 200 });
const entryLoaders = new Map<string, () => Promise<Doc[] | null | undefined>>();
export function entriesLoader(page: string) { // stable per page, for useLoaded
  if (!entryLoaders.has(page)) {
    entryLoaders.set(page, () => once(`entries:${page}`, () => readEntries(page)));
  }
  return entryLoaders.get(page)!;
}

// Each page reads only what it shows (Firestore bills per document returned; free quota 50k/day).
const announcementsLoaders = new Map<number, () => Promise<Doc[] | null | undefined>>();
export function announcementsLoader(limit: number) { // stable per limit, for useLoaded
  if (!announcementsLoaders.has(limit)) {
    announcementsLoaders.set(limit, () =>
      once(`announcements:${limit}`, () => query('announcements', { where: [{ field: 'published', op: 'EQUAL', value: true }], orderBy: { field: 'publishedAt', desc: true }, limit })));
  }
  return announcementsLoaders.get(limit)!;
}
// Marked BMC Proper sessions alone: the whole calendar is capped and could cut one off.
export const loadProperEntries = () => once('entries:bmcProper', () => query('contentEntries', { where: [{ field: 'page', op: 'EQUAL', value: 'calendar' }, { field: 'status', op: 'EQUAL', value: 'published' }, { field: 'data.bmcProper', op: 'EQUAL', value: '1' }], limit: 100 }));
// Approved reviews only (rules: published == true), newest first.
export const loadReviews = () => once('reviews', () => query('reviews', { where: [{ field: 'published', op: 'EQUAL', value: true }], orderBy: { field: 'publishedAt', desc: true }, limit: 12 }));
// Small admin-edited lists (rules: public read). Each page reads only its own.
export const loadFaqs = () => once('faqs', () => query('faqs', { orderBy: { field: 'order' }, limit: 100 }));
export const loadCommittees = () => once('committees', () => query('committees', { orderBy: { field: 'order' }, limit: 50 }));
export const loadGlossary = () => once('glossary', () => query('glossary', { limit: 200 }));
export const loadMedia = () => once('media', () => query('media', { orderBy: { field: 'order' }, limit: 100 }));
export const loadProgramPages = () => once('programPages', () => query('programPages', { limit: 20 }));
export const loadSurveys = () => once('surveys', () => query('surveys', { limit: 50 }));
export const loadCurrentOfficers = () => once('officers:current', () => query('officers', { where: [{ field: 'current', op: 'EQUAL', value: true }], limit: 50 }));
// Leadership lists every term; current officers sort first so the cap never drops them.
export const loadOfficers = () => once('officers', () => query('officers', { orderBy: { field: 'current', desc: true }, limit: 300 }));
// Every climb, newest first, for the Climb/Hike Log (the page keeps only the completed ones).
export const loadClimbLog = () => once('climbs:log', () => query('climbs', { where: [{ field: 'startDate', op: 'GREATER_THAN_OR_EQUAL', value: manilaYearStart(1990) }], orderBy: { field: 'startDate', desc: true }, limit: 300 }));
// /explore/mountains: the weekly-refreshed peaks plus every climb (for MMS's next and past climbs on each peak).
export const loadMountainPage = () => once('mountains:page', async () => {
  const [mountains, climbs] = await Promise.all([query('mountains', { orderBy: { field: 'elevationM', desc: true }, limit: 300 }), loadClimbLog()]);
  return mountains?.length ? [{ mountains, climbs: climbs ?? [] }] : mountains;
});
// Climbs by start date (needs `startDate` as a Timestamp). Current view: this Manila year onward. Archive: one year.
const climbsLoaders = new Map<string, () => Promise<Doc[] | null | undefined>>();
export function climbsLoader(fromYear: number, onlyThatYear: boolean) { // stable per key, for useLoaded
  const key = `climbs:${fromYear}:${onlyThatYear}`;
  if (!climbsLoaders.has(key)) {
    const where: Filter[] = [{ field: 'startDate', op: 'GREATER_THAN_OR_EQUAL', value: manilaYearStart(fromYear) }];
    if (onlyThatYear) where.push({ field: 'startDate', op: 'LESS_THAN', value: manilaYearStart(fromYear + 1) });
    climbsLoaders.set(key, () => once(key, () => query('climbs', { where, orderBy: { field: 'startDate' }, limit: 200 })));
  }
  return climbsLoaders.get(key)!;
}
// Planned climbs may have no start date yet, so the date-range query above misses them.
export const loadPlannedClimbs = () => once('climbs:planned', () => query('climbs', { where: [{ field: 'status', op: 'EQUAL', value: 'planned' }], limit: 50 }));
export const loadClimbAddresses = () => loadClimbLog().then((docs) => docs && climbAddresses(docs));
async function readClimb(id: string): Promise<Doc | null> {
  const doc = (await request(`/climbs/${encodeURIComponent(id)}`)) as { fields?: Parameters<typeof decodeFields>[0] } | null;
  return doc?.fields ? publicClimb({ id, ...decodeFields(doc.fields) }) : null;
}
// By id, or by readable address (looked up in the climb list first).
export const climbLoader = (id: string): Promise<Doc | null | undefined> =>
  once(`climb:${id}`, async () => {
    if (isAddress(id)) {
      const addresses = await loadClimbAddresses();
      if (addresses === undefined) throw new Error('Climb list unavailable');
      const found = addresses && climbIdAt(addresses, id);
      if (found) {
        const climb = await climbLoader(found);
        if (climb === undefined) throw new Error('Climb unavailable'); // failed, not missing: can be retried
        return climb;
      }
    }
    return readClimb(id);
  });
// Calendar changes published elsewhere show on an open event page, its linked Training record's too.
// A failed read throws and leaves the page as it is.
export async function refreshEvents(recordId?: string): Promise<void> {
  const [docs, record] = await Promise.all([readEntries('calendar'), recordId ? readClimb(recordId) : null]);
  if (!docs) throw new Error('No answer');
  cache.set('entries:calendar', Promise.resolve(docs));
  if (recordId) cache.set(`climb:${recordId}`, Promise.resolve(record));
  retryReads();
}
// Merch (ADR 0017): published items; a single item for its page (drafts read as null).
export const loadMerch = () => once('merch', () => query('merch', { where: [{ field: 'published', op: 'EQUAL', value: true }], limit: 50 }));
export const merchLoader = (id: string) =>
  once(`merch:${id}`, async () => {
    const doc = (await request(`/merch/${encodeURIComponent(id)}`).catch((e: Error) => (e.message.endsWith('403') ? null : Promise.reject(e)))) as { fields?: Parameters<typeof decodeFields>[0] } | null; // draft: hidden
    return doc?.fields ? { id, ...decodeFields(doc.fields) } : null;
  });
// Daily public counts (functions refreshSiteStats); one doc, as a one-row list for the live-page swap.
export const loadSiteStats = () =>
  once('siteStats', async () => {
    const doc = (await request('/siteStats/public')) as { fields?: Parameters<typeof decodeFields>[0] } | null;
    return doc?.fields ? [decodeFields(doc.fields)] : null;
  });
export const loadSettings = () =>
  once('settings', async () => {
    const doc = (await request('/siteSettings/site')) as { fields?: Parameters<typeof decodeFields>[0] } | null;
    return doc?.fields ? decodeFields(doc.fields) : null;
  });

// R5c static fallback: dist/snapshot.json is written at deploy (scripts/snapshot.mjs) with the same reads, raw REST JSON.
type Rows = Parameters<typeof decodeQuery>[0];
interface Snapshot { announcements?: Rows; faqs?: Rows; committees?: Rows; glossary?: Rows; programPages?: Rows; media?: Rows; surveys?: Rows; officers?: Rows; climbs?: Rows; settings?: { fields?: Parameters<typeof decodeFields>[0] } | null }
let snapshot: Promise<Snapshot | null> | null = null;
const loadSnapshot = () => (snapshot ??= fetch(asset('/snapshot.json')).then((r) => (r.ok ? (r.json() as Promise<Snapshot>) : null)).catch(() => null)); // dev: HTML fallback, not JSON

const startMs = (d: Doc) => (d.startDate instanceof Date ? d.startDate.getTime() : 0);

const rowsOf = (r?: Rows) => (Array.isArray(r) ? decodeQuery(r) : undefined);

function climbsIn(s: Snapshot, year: number, onlyThatYear: boolean) {
  const from = manilaYearStart(year).getTime();
  const to = onlyThatYear ? manilaYearStart(year + 1).getTime() : Infinity;
  return rowsOf(s.climbs)?.filter((c) => startMs(c) >= from && startMs(c) < to).map(publicClimb);
}

// Cache id (see the loaders above) → the same answer from the snapshot. A switch, not a lookup table: the id can
// contain a climb id from the URL, so nothing is dispatched by name (CodeQL js/unvalidated-dynamic-method-call).
const announcementsFrom = (s: Snapshot, n: string) => rowsOf(s.announcements)?.slice(0, Number(n) || 30);
const officersFrom = (s: Snapshot, which: string) => {
  const all = rowsOf(s.officers);
  return which === 'current' ? all?.filter((o) => o.current === true) : all;
};
const settingsFrom = (s: Snapshot) => (s.settings?.fields ? decodeFields(s.settings.fields) : null);
const climbFrom = (s: Snapshot, id: string) => {
  const climb = rowsOf(s.climbs)?.find((c) => c.id === id);
  return climb ? publicClimb(climb) : null;
};

// The small admin-edited lists (FAQs, committees, glossary, media).
function listFrom(s: Snapshot, kind: string) {
  switch (kind) {
    case 'faqs': return rowsOf(s.faqs);
    case 'committees': return rowsOf(s.committees);
    case 'glossary': return rowsOf(s.glossary);
    case 'media': return rowsOf(s.media);
    case 'programPages': return rowsOf(s.programPages);
    default: return undefined;
  }
}

export function snapshotFor(id: string, s: Snapshot): Doc[] | Doc | null | undefined {
  const [kind, a = '', b = ''] = id.split(':');
  switch (kind) {
    case 'announcements': return announcementsFrom(s, a);
    case 'surveys': return rowsOf(s.surveys);
    case 'officers': return officersFrom(s, a);
    case 'settings': return settingsFrom(s);
    case 'climb': return climbFrom(s, a);
    case 'climbs': return a === 'log' ? rowsOf(s.climbs)?.map(publicClimb) : climbsIn(s, Number(a), b === 'true');
    default: return listFrom(s, kind);
  }
}

async function fromSnapshot(id: string) {
  const s = await loadSnapshot();
  return s ? snapshotFor(id, s) : undefined;
}
