// Published contentEntries (ADR 0010) → the blocks public pages already render. Real entries replace a page's sample blocks.
import type { Doc } from '../lib/firestoreRest';
import { FIELDS } from './contentEntries';
import type { ContentPage } from './contentRights';
import type { CalendarEvent } from '../lib/monthGrid';
import type { ContentBlock } from './subpages';

interface Item { id?: string; title: string; data: Record<string, string> }
interface Source { page: ContentPage; keep?: (item: Item) => boolean; build: (items: Item[]) => ContentBlock[] }

const str = (v: unknown) => (typeof v === 'string' ? v : '');

const toItem = (d: Doc): Item => {
  const raw = (d.data && typeof d.data === 'object' ? d.data : {}) as Doc;
  return { id: str(d.id) || undefined, title: str(d.title), data: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, str(v)])) };
};

function optionLabel(page: ContentPage, key: string, value: string): string {
  return FIELDS[page].find((f) => f.key === key)?.options?.find(([k]) => k === value)?.[1] ?? value;
}

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dayOnly = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: 'UTC' });
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function dateLabel(start: string, end = ''): string {
  if (!start) return '';
  const from = asDate(start);
  if (!end || end <= start) return day.format(from);
  const to = asDate(end);
  const sameMonth = from.getUTCMonth() === to.getUTCMonth() && from.getUTCFullYear() === to.getUTCFullYear();
  return sameMonth ? `${day.format(from)}–${dayOnly.format(to)}` : `${day.format(from)} – ${day.format(to)}`;
}

const given = (v: string | undefined) => v || undefined;
const https = (v: string | undefined) => (/^https:\/\//i.test(v ?? '') ? v : undefined);
const toEvent = (i: Item): CalendarEvent => {
  const d = i.data;
  return {
    start: d.date ?? '', end: given(d.endDate), title: i.title, kind: optionLabel('calendar', 'kind', d.kind ?? ''), detail: given(d.place),
    details: given(d.details), url: https(d.url), poster: https(d.poster), course: given(d.course), activities: given(d.activities),
    expectations: given(d.expectations), needs: given(d.needs), agenda: given(d.agenda), speakers: given(d.speakers), required: d.required === '1' || undefined, entryId: i.id, removed: d.removed === '1' || undefined,
  };
};

const calendarBlocks = (items: Item[]): ContentBlock[] => [{
  type: 'calendar', eyebrow: 'Calendar', title: 'Calendar of activities.',
  events: items.filter((i) => i.data.date).map(toEvent),
}];

const mediaCards = (eyebrow: string, title: string) => (items: Item[]): ContentBlock[] => [{
  type: 'cards', eyebrow, title,
  items: items.map((i) => ({ title: i.title, description: i.data.details ?? '', href: i.data.url, linkLabel: 'Open' })),
}];

// One text block per entry; the section picks the eyebrow and which page shows it.
const textBlocks = (page: ContentPage) => (items: Item[]): ContentBlock[] => items.map((i) => ({
  type: 'text', eyebrow: optionLabel(page, 'section', i.data.section ?? ''), title: i.title,
  paragraphs: (i.data.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
}));

const placeCards = (eyebrow: string, title: string, place: 'mountain' | 'region') => (items: Item[]): ContentBlock[] => [{
  type: 'cards', eyebrow, title,
  items: items.map((i) => ({ tag: place === 'mountain' ? i.data.region : undefined, title: i.data.mountain || i.title, description: i.data.details ?? '', href: i.data.url, linkLabel: i.data.url ? 'More' : undefined })),
}];

// Special events: one card per event, its date as the tag.
const eventCards = (items: Item[]): ContentBlock[] => [{
  type: 'cards', eyebrow: 'Special events', title: 'Our special events.',
  items: [...items].sort((a, b) => (a.data.date ?? '').localeCompare(b.data.date ?? '')).map((i) => ({
    tag: dateLabel(i.data.date ?? '', i.data.endDate), title: i.title, meta: i.data.place, description: i.data.details ?? '', href: https(i.data.url), linkLabel: i.data.url ? 'More' : undefined,
  })),
}];

const kindIs = (kind: string) => (i: Item) => i.data.kind === kind;
const sectionIn = (...sections: string[]) => (i: Item) => sections.includes(i.data.section ?? '');

const SOURCES: Record<string, Source> = {
  '/activities/calendar': { page: 'calendar', build: calendarBlocks },
  '/media/photos': { page: 'media', keep: kindIs('album'), build: mediaCards('Albums', 'Photo albums.') },
  '/media/videos': { page: 'media', keep: kindIs('video'), build: mediaCards('Videos', 'Videos.') },
  '/media/publications': { page: 'media', keep: kindIs('publication'), build: mediaCards('Publications', 'Publications.') },
  '/media/archives': { page: 'media', keep: kindIs('archive'), build: mediaCards('Archives', 'From the vault.') },
  '/activities/special-events': { page: 'calendar', keep: (i) => kindIs('special')(i) && i.data.removed !== '1', build: eventCards },
  '/membership/benefits': { page: 'membership', keep: sectionIn('benefits', 'fees'), build: textBlocks('membership') },
  '/about/our-story': { page: 'about', keep: sectionIn('story'), build: textBlocks('about') },
  '/about/mission': { page: 'about', keep: sectionIn('mission'), build: textBlocks('about') },
  '/about/history': { page: 'about', keep: sectionIn('history'), build: textBlocks('about') },
  '/community/members': { page: 'about', keep: sectionIn('members'), build: textBlocks('about') },
  '/community/conservation': { page: 'about', keep: sectionIn('conservation'), build: textBlocks('about') },
  '/community/volunteer': { page: 'about', keep: sectionIn('volunteer'), build: textBlocks('about') },
  '/membership/join': { page: 'membership', keep: sectionIn('requirements', 'steps'), build: textBlocks('membership') },
  '/explore/trails': { page: 'trails', build: placeCards('Trails', 'Trail itineraries.', 'mountain') },
  '/explore/destinations': { page: 'destinations', build: placeCards('Destinations', 'Where we climb.', 'region') },
};

export const ENTRY_PATHS = Object.keys(SOURCES);
export const entryPageOf = (path: string): ContentPage | null => SOURCES[path]?.page ?? null;

const updatedFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });

// Newest publish (updatedAt) among the entries, so readers can tell fresh from stale (#455).
function updatedLabel(docs: Doc[]) {
  const latest = Math.max(0, ...docs.map((d) => (d.updatedAt instanceof Date ? d.updatedAt.getTime() : 0)));
  return latest ? `Updated ${updatedFmt.format(latest)}` : undefined;
}

// Blocks for one page from its published entries; empty when none apply (the page keeps its sample blocks).
export function entryBlocks(path: string, docs: Doc[]): ContentBlock[] {
  const source = SOURCES[path];
  if (!source) return [];
  const shown = docs.map((d) => [d, toItem(d)] as const).filter(([, i]) => i.title && (source.keep?.(i) ?? true));
  if (!shown.length) return [];
  const [first, ...rest] = source.build(shown.map(([, i]) => i));
  const updated = updatedLabel(shown.map(([d]) => d)); // only this page's entries: pages share an entry page
  return first ? [{ ...first, ...(updated && { updated }) }, ...rest] : [];
}

// "Edit event" on a sample event: a new calendar entry filled in from it. Only known fields, cut to their limits.
export type EventLike = { start: string; end?: string; title: string; kind?: string; detail?: string; details?: string; url?: string; poster?: string; course?: string; activities?: string; expectations?: string; needs?: string; agenda?: string; speakers?: string; required?: boolean };
const KIND_KEY: Record<string, string> = { climb: 'climb', 'open climb': 'climb', training: 'training', organization: 'event', outreach: 'outreach', conservation: 'conservation', special: 'special' };

export function eventDraft(e: EventLike): { page: 'calendar'; title: string; data: Record<string, string> } {
  const given: Record<string, string | undefined> = { date: e.start, endDate: e.end, place: e.detail, kind: KIND_KEY[(e.kind ?? '').toLowerCase()], details: e.details, url: e.url, poster: e.poster, course: e.course, activities: e.activities, expectations: e.expectations, needs: e.needs, agenda: e.agenda, speakers: e.speakers, required: e.required ? '1' : undefined };
  const data: Record<string, string> = {};
  for (const f of FIELDS.calendar) {
    const v = given[f.key];
    if (v && (f.type !== 'records' || v.length <= f.max)) data[f.key] = v.slice(0, f.max); // cut JSON is no JSON
  }
  return { page: 'calendar', title: e.title.slice(0, 200), data };
}

const name = (t: string) => t.trim().toLowerCase();
const sameEvent = (a: EventLike, b: EventLike) => name(a.title) === name(b.title) || (a.start === b.start && (a.end ?? '') === (b.end ?? ''));
// Sample events no real entry stands for yet (same title, or same dates).
export const samplesLeft = <T extends EventLike>(samples: T[], real: EventLike[]): T[] => samples.filter((s) => !real.some((e) => sameEvent(e, s)));

// The calendar keeps the planned schedule: a published event takes the place of the sample it was made from
// (same title, or same dates); the other sample events stay. A removed event still hides its sample.
export function withSampleEvents(live: ContentBlock[], samples: ContentBlock[] | undefined): ContentBlock[] {
  const real = live.find((b) => b.type === 'calendar');
  const sample = samples?.find((b) => b.type === 'calendar');
  if (real?.type !== 'calendar') return live;
  const shown = real.events.filter((e) => !e.removed);
  if (sample?.type !== 'calendar' || !samples) return live.map((b) => (b === real ? { ...real, events: shown } : b));
  const events = [...samplesLeft(sample.events, real.events), ...shown].sort((a, b) => a.start.localeCompare(b.start));
  return samples.map((b) => (b === sample ? { ...sample, events, ...(real.updated && { updated: real.updated }) } : b));
}

// The calendar with the Open Climbs schedule: a climb takes the place of a calendar event with its title or dates.
export function withClimbEvents(events: CalendarEvent[], climbs: CalendarEvent[]): CalendarEvent[] {
  if (!climbs.length) return events;
  return [...samplesLeft(events, climbs), ...climbs].sort((a, b) => a.start.localeCompare(b.start));
}
