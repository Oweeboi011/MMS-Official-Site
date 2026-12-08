// Members directory, beyond climbs (owner ask 2026-12-05): committees, club posts, experience, training attended,
// talks given and events going. Plain data: the page loads each source, this joins them per account.
import type { CalendarEvent } from '../lib/monthGrid';
import { dateLabel } from './entryBlocks';
import { eventId } from './eventRsvp';
import { eventPath } from './eventPaths';
import { LEVELS } from './memberDetails';
import { rowsFromForm } from './records';

export interface EventItem { id: string; title: string; date: string; to: string; note?: string }
export interface Post { name: string; role: string; body: string; term: string; current: boolean; uid?: string }
export interface ContributionSources {
  events: CalendarEvent[]; // the calendar: titles, dates and speakers
  participants: { eventId: string; uid: string; attended: boolean }[];
  going: { eventId: string; uid: string }[];
  experience: Map<string, string>; // uid → level the member gave on My details
  posts: Post[]; // Leadership (current and past) and committee heads: by linked account, else by a unique name
}
export interface Contributions { posts: string[]; experience: string; trained: EventItem[]; speaker: EventItem[]; going: EventItem[] }

const BODY: Record<string, string> = { execom: 'ExeCom', tcomm: 'TCom', bot: 'BOT' };
const LEVEL = new Map<string, string>(LEVELS);
const nameKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const push = <T>(m: Map<string, T[]>, k: string, v: T) => m.set(k, [...(m.get(k) ?? []), v]);
function postLabel(p: Post): string {
  const post = `${BODY[p.body] ?? p.body} ${p.role}`;
  if (p.current) return `${post} (current)`;
  return p.term ? `${post}, ${p.term}` : post;
}

function item(e: CalendarEvent, note?: string): EventItem {
  return { id: eventId(e), title: e.title, date: dateLabel(e.start, e.end), to: eventPath(e), ...(note ? { note } : {}) };
}

// Per account: who attended which session (TCom's tick), spoke where, and pressed Going.
function byEvent(s: ContributionSources) {
  const events = new Map(s.events.filter((e) => !e.removed).map((e) => [eventId(e), e]));
  const trained = new Map<string, EventItem[]>();
  const speaker = new Map<string, EventItem[]>();
  const going = new Map<string, EventItem[]>();
  for (const p of s.participants) {
    const e = events.get(p.eventId);
    if (p.uid && p.attended && e) push(trained, p.uid, item(e));
  }
  for (const g of s.going) {
    const e = events.get(g.eventId);
    if (e) push(going, g.uid, item(e));
  }
  for (const e of events.values()) {
    for (const r of rowsFromForm(e.speakers)) if (typeof r.uid === 'string' && r.uid) push(speaker, r.uid, item(e, String(r.topic ?? '')));
  }
  return { trained, speaker, going };
}

export function contributions(users: { uid: string; name: string }[], s: ContributionSources): Map<string, Contributions> {
  const { trained, speaker, going } = byEvent(s);
  const linked = new Map<string, string[]>();
  const byName = new Map<string, string[]>();
  for (const p of s.posts) {
    if (p.uid) push(linked, p.uid, postLabel(p));
    else push(byName, nameKey(p.name), postLabel(p));
  }
  const named = new Map<string, number>();
  for (const u of users) named.set(nameKey(u.name), (named.get(nameKey(u.name)) ?? 0) + 1);
  const postsByName = (name: string) => (name && named.get(nameKey(name)) === 1 ? byName.get(nameKey(name)) ?? [] : []); // a shared name: nobody's
  return new Map(users.map((u) => [u.uid, {
    posts: [...(linked.get(u.uid) ?? []), ...postsByName(u.name)], experience: LEVEL.get(s.experience.get(u.uid) ?? '') ?? '—',
    trained: trained.get(u.uid) ?? [], speaker: speaker.get(u.uid) ?? [], going: going.get(u.uid) ?? [],
  }]));
}
