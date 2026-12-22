import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { glossary } from '../data/glossary';
import { termPattern } from '../lib/terms';
import { faqs, gallery, openClimbs, videos, type Announcement, type Faq, type Officer, type Photo, type Survey, type Video } from '../data/content';
import {
  applyProgramPage, committeesBlocks, committeesPath, currentExecom, glossaryBlocks, glossaryPath, leadershipBlocks, leadershipPath, memberStatsBlocks, membersPath, pendingSettings, sampleSettings, storiesBlocks, storiesPath, toAnnouncement, toFaqs, toGallery, toGlossaryEntries, toSettings, toSurveys, toVideos,
  type SiteSettings,
} from '../data/liveContent';
import { announcedClimbs, climbEvents, isTraining, splitSchedule, toClimb, type ScheduleClimb } from '../data/climbs';
import type { ProgramPageData } from '../data/pages';
import type { ContentBlock } from '../data/subpages';
import type { Doc } from '../lib/firestoreRest';
import { HOME_BLOCKS, pageHeading, sectionBlock, type Heading, type HomeBlock } from '../data/headings';
import { programSlug } from '../data/pages';
import type { SiteSection, SiteSubpage } from '../data/sitemap';
import { readAttempt, subscribeReads } from './readStatus';
import { mountainBlocks, mountainsPath, type MountainPage } from '../data/mountains';
import type { CalendarEvent } from '../lib/monthGrid';
import { manilaYear } from '../lib/manila';
import { climbLogBlocks, climbLogPath } from '../data/climbLog';
import { ENTRY_PATHS, entryBlocks, entryPageOf, withClimbEvents, withSampleEvents } from '../data/entryBlocks';
import { announcementsLoader, climbsLoader, entriesLoader, loadClimbLog, loadPlannedClimbs, loadCommittees, loadMountainPage, loadCurrentOfficers, loadProgramPages, loadFaqs, loadGlossary, loadMedia, loadOfficers, loadReviews, loadSettings, loadSiteStats, loadSurveys, publicReadsEnabled } from './publicData';

// undefined = loading or failed (show nothing); null = nothing there (not configured, no doc). `load` must be module-level.
export function useLoaded<T>(load: (() => Promise<T | null | undefined>) | null): T | null | undefined {
  const [value, setValue] = useState<T | null | undefined>(load && publicReadsEnabled ? undefined : null);
  const attempt = useSyncExternalStore(subscribeReads, readAttempt, () => 0); // "Try again" re-runs the loader
  useEffect(() => {
    if (!load || !publicReadsEnabled) return undefined;
    let live = true;
    void load().then((v) => { if (live) setValue(v); });
    return () => { live = false; };
  }, [load, attempt]);
  return value;
}

// Nothing entered yet (empty or no answer) → sample list, as before item 22 (officers confirm content first, item 11).
function liveOr<T>(docs: Doc[] | null | undefined, live: (d: Doc[]) => T[], sample: T[]): T[] {
  if (docs === undefined) return [];
  return docs?.length ? live(docs) : sample;
}

// Like liveOr, but a collection with docs of other kinds only (e.g. media with videos but no photos) keeps the sample for this list.
function liveListOr<T>(docs: Doc[] | null | undefined, live: (d: Doc[]) => T[], sample: T[]): T[] {
  if (docs === undefined) return [];
  const rows = docs ? live(docs) : [];
  return rows.length ? rows : sample;
}

export const useFaqs = (): Faq[] => liveListOr(useLoaded(loadFaqs), toFaqs, faqs);
export const useGallery = (): Photo[] => liveListOr(useLoaded(loadMedia), toGallery, gallery);
export const useVideos = (): Video[] => liveListOr(useLoaded(loadMedia), toVideos, videos);

const ANNOUNCEMENTS_PAGE = 30;
export const useAnnouncements = (limit = ANNOUNCEMENTS_PAGE): Announcement[] =>
  liveOr(useLoaded(announcementsLoader(limit)), (d) => d.map(toAnnouncement), []).slice(0, limit);
export const useSurveys = (): Survey[] => liveOr(useLoaded(loadSurveys), (d) => toSurveys(d, new Date()), []);
export const useExecom = (fallback: Officer[]): Officer[] => liveOr(useLoaded(loadCurrentOfficers), currentExecom, fallback);

export function useSiteSettings(): SiteSettings {
  const doc = useLoaded(loadSettings);
  if (doc === undefined) return pendingSettings;
  return doc ? toSettings(doc) : sampleSettings;
}

export const useHeading = (block: HomeBlock): Heading => useSiteSettings().headings[HOME_BLOCKS[block]];
export const useSectionHeading = (section: SiteSection): Heading => useSiteSettings().headings[sectionBlock(section)];
// Hero and card text of a section's subpages (one hook call for a whole card list).
export function usePageHeadings(section: SiteSection): (page: SiteSubpage) => Heading {
  const { headings } = useSiteSettings();
  return (page) => pageHeading(headings, section, page);
}

// Nothing entered (null or empty) keeps the sample blocks; still loading ([]) shows none, so sample never flashes over real data.
function swapIn(blocks: ContentBlock[], docs: Doc[] | null | undefined, live: (b: ContentBlock[], d: Doc[]) => ContentBlock[]): ContentBlock[] {
  return docs === null || docs?.length === 0 ? blocks : live(blocks, docs ?? []);
}

// Officer-submitted entries (ADR 0010): real entries replace the sample blocks; none keeps the sample.
// The calendar mixes them (withSampleEvents). A page with no sample blocks (e.g. videos) shows only entries.
function fromEntries(path: string, blocks: ContentBlock[] | undefined, docs: Doc[] | null | undefined): ContentBlock[] | undefined {
  if (docs === undefined) return blocks ? [] : blocks;
  const live = entryBlocks(path, docs ?? []);
  if (!live.length) return blocks;
  return entryPageOf(path) === 'calendar' ? withSampleEvents(live, blocks) : live;
}

// Search: every entry-fed page's published entries in one load (each entry page is read once and cached).
const ENTRY_PAGES = [...new Set(ENTRY_PATHS.flatMap((p) => entryPageOf(p) ?? []))];
// A page that fails to load keeps its sample; the others still show their entries.
const loadAllEntries = () => Promise.all(ENTRY_PAGES.map(async (page) => [page, await entriesLoader(page)().catch(() => null)] as const));
export function useEntryBlocks(): (path: string, sample: ContentBlock[] | undefined) => ContentBlock[] | undefined {
  const loaded = useLoaded(loadAllEntries);
  return useCallback((path, sample) => {
    const page = entryPageOf(path);
    return page ? fromEntries(path, sample, new Map(loaded ?? []).get(page) ?? null) : sample;
  }, [loaded]);
}

interface LivePage { load: () => Promise<Doc[] | null | undefined>; swap: (blocks: ContentBlock[], docs: Doc[]) => ContentBlock[] }

// Pages whose sample blocks give way to live data. A Map, so the URL never picks a function by name; loaders are
// called lazily and the arrow functions are module-level, so useLoaded sees the same function every render.
const LIVE_PAGES = new Map<string, LivePage>([
  [leadershipPath, { load: () => loadOfficers(), swap: leadershipBlocks }],
  [committeesPath, { load: () => loadCommittees(), swap: committeesBlocks }],
  [glossaryPath, { load: () => loadGlossary(), swap: glossaryBlocks }],
  [storiesPath, { load: () => loadReviews(), swap: storiesBlocks }],
  [membersPath, { load: () => loadSiteStats(), swap: memberStatsBlocks }],
  [climbLogPath, { load: () => loadClimbLog(), swap: (b, d) => climbLogBlocks(b, d, new Date()) }],
  [mountainsPath, { load: () => loadMountainPage(), swap: (b, d) => mountainBlocks(b, d[0] as unknown as MountainPage | undefined, new Date()) }],
]);

export function useLiveBlocks(path: string, blocks: ContentBlock[] | undefined): ContentBlock[] | undefined {
  const entryPage = entryPageOf(path);
  const entryDocs = useLoaded(entryPage ? entriesLoader(entryPage) : null);
  const page = LIVE_PAGES.get(path);
  const docs = useLoaded(page?.load ?? null);
  const base = entryPage ? fromEntries(path, blocks, entryDocs) : blocks; // entries first, then live data (members counts)
  if (!base || !page) return base;
  return swapIn(base, docs, page.swap);
}

export interface ClimbSchedule {
  upcoming: ScheduleClimb[];
  completed: ScheduleClimb[];
  loading: boolean;
}

const sampleSchedule: ClimbSchedule = { upcoming: openClimbs.map((c) => ({ ...c, over: false })), completed: [], loading: false };

const KINDS = { open: (c: ScheduleClimb) => !isTraining(c), training: isTraining, all: () => true };

// The current view also loads planned climbs and calendar entries; null until the climbs themselves load.
function useScheduleDocs(year: number, current: boolean, withCalendar: boolean): Doc[][] | null {
  const docs = useLoaded(climbsLoader(year, !current));
  const planned = useLoaded(current ? loadPlannedClimbs : null);
  const calendar = useLoaded(current && withCalendar ? entriesLoader('calendar') : null);
  return docs === undefined ? null : [docs ?? [], planned ?? [], calendar ?? []];
}

// Dated climbs, planned ones (not already loaded) and calendar climbs announced without a climb page.
function scheduleRows([docs, planned, calendar]: Doc[][], kind: keyof typeof KINDS, now: Date): ScheduleClimb[] {
  const seen = new Set(docs.map((d) => d.id));
  const climbs = [...docs, ...planned.filter((d) => !seen.has(d.id))].flatMap((d) => toClimb(d, now) ?? []).filter(KINDS[kind]);
  return kind === 'training' ? climbs : [...climbs, ...announcedClimbs(calendar, climbs, now)];
}

// year = null: this year (sample until climbs exist); a past year: its completed climbs. `kind`: Open Climbs leave
// training (BMCM) climbs out, the BMCM page lists only those, calendar and search show all.
export function useClimbSchedule(year: number | null, kind: keyof typeof KINDS = 'open'): ClimbSchedule {
  const now = new Date();
  const thisYear = manilaYear(now);
  const current = year === null;
  const docs = useScheduleDocs(year ?? thisYear, current, kind !== 'training');
  if (!docs) return { upcoming: [], completed: [], loading: true };
  const listed = scheduleRows(docs, kind, now);
  if (!listed.length && current) return kind === 'training' ? { upcoming: [], completed: [], loading: false } : sampleSchedule;
  const { upcoming, completed } = splitSchedule(listed, year ?? thisYear);
  return { upcoming: current ? upcoming : [], completed, loading: false };
}

// The calendar's events plus this year's Open Climbs (live only; the sample climbs have no dates).
export function useCalendarEvents(events: CalendarEvent[]): CalendarEvent[] {
  const { upcoming, completed } = useClimbSchedule(null, 'all');
  return withClimbEvents(events, climbEvents([...completed, ...upcoming]));
}

export interface TermIndex { names: Map<string, string>; pattern: RegExp }

const indexOf = (entries: { term: string; name: string }[]): TermIndex => {
  const names = new Map(entries.map((g) => [g.term, g.name]));
  return { names, pattern: termPattern([...names.keys()]) };
};
const sampleIndex = indexOf(glossary);
const liveIndexes = new WeakMap<Doc[], TermIndex>();

// Terms explained on hover. The sample list until the glossary has entries (and while it loads, so text never shifts).
export function useTermIndex(): TermIndex {
  const docs = useLoaded(loadGlossary);
  if (!docs?.length) return sampleIndex;
  let index = liveIndexes.get(docs);
  if (!index) {
    const entries = toGlossaryEntries(docs);
    index = entries.length ? indexOf(entries) : sampleIndex;
    liveIndexes.set(docs, index);
  }
  return index;
}

// A program page with admin-entered parts applied (matched by the last part of its path); the sample while nothing is entered.
export function useProgramPage(page: ProgramPageData): ProgramPageData {
  const docs = useLoaded(loadProgramPages);
  const slug = programSlug(page.path);
  return applyProgramPage(page, docs?.find((d) => d.slug === slug));
}
