// What the admin site map needs to judge each page: collection sizes, site settings and published climbs (counts are aggregate reads).
import { collection, doc, getCount, getDoc, query, where } from 'firebase/firestore/lite';
import type { PageFacts } from '../data/siteMapStatus';
import { programSlug } from '../data/pages';
import { programPages } from '../data/programPages';
import { firebase } from './firebase';
import { registrationEnabled, writesEnabled } from './firebaseEnv';

const COLLECTIONS = ['announcements', 'officers', 'committees', 'surveys', 'faqs', 'glossary', 'media', 'reviews', 'sportfestGames', 'mountains'];

// Pages fed by officer-submitted entries (ADR 0010).
const ENTRY_PAGES = ['calendar', 'media', 'membership', 'trails', 'destinations', 'about'];

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// One level of nesting is enough for siteSettings (socials.facebook).
function flatten(data: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === 'object') for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) out[`${k}.${k2}`] = text(v2);
    else out[k] = text(v);
  }
  return out;
}

// Each read stands alone: one refused collection is reported, it doesn't blank the whole map.
export async function loadSiteFacts(): Promise<PageFacts> {
  const { db } = firebase();
  const unreadable: string[] = [];
  const attempt = async <T>(what: string, run: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await run();
    } catch {
      unreadable.push(what);
      return fallback;
    }
  };
  const count = async (name: string, ...w: ReturnType<typeof where>[]) => (await getCount(query(collection(db, name), ...w))).data().count;
  const published = async (page: string) => count('contentEntries', where('page', '==', page), where('status', '==', 'published'));
  const [counts, entryCounts, programCounts, openClimbs, settings] = await Promise.all([
    Promise.all(COLLECTIONS.map(async (c) => [c, await attempt(c, () => count(c), 0)] as const)),
    Promise.all(ENTRY_PAGES.map(async (p) => [`entries:${p}`, await attempt(`contentEntries (${p})`, () => published(p), 0)] as const)),
    Promise.all(programPages.map(async (p) => [`program:${programSlug(p.path)}`, await attempt(`programPages (${programSlug(p.path)})`, () => count('programPages', where('slug', '==', programSlug(p.path))), 0)] as const)),
    attempt('climbs', () => count('climbs', where('status', '==', 'open')), 0),
    attempt('siteSettings', () => getDoc(doc(db, 'siteSettings', 'site')), null),
  ]);
  return { counts: Object.fromEntries([...counts, ...entryCounts, ...programCounts]), settings: settings?.exists() ? flatten(settings.data()) : {}, openClimbs, registrationOpen: registrationEnabled, writesEnabled, unreadable };
}
