// Members directory, beyond climbs (owner ask 2026-12-05): committees, organization posts, experience, training attended,
// and talks given. Plain data: the page loads each source, this joins them per account.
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
  experience: Map<string, string>; // uid → level the member gave on My details
  posts: Post[]; // Leadership (current and past) and committee heads: by linked account, else by a unique name
}
// One post, split for the profile: "President" at "ExeCom", 2025–2027, current.
export interface RoleItem { org: string; title: string; term: string; current: boolean }
export interface Contributions { posts: string[]; roles: RoleItem[]; experience: string; trained: EventItem[]; speaker: EventItem[] }

const BODY: Record<string, string> = { execom: 'ExeCom', tcomm: 'TCom', bot: 'BOT', appointed: 'MMS' }; // appointed: auditor, tribe reps
const LEVEL = new Map<string, string>(LEVELS);
const nameKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const push = <T>(m: Map<string, T[]>, k: string, v: T) => m.set(k, [...(m.get(k) ?? []), v]);
// TCom's posts by their full title (owner, 2026-12-17), whatever short form the Leadership row uses.
const TCC = 'Training Committee Chairman (TCC)';
const ATCC = 'Assistant Training Committee Chairman (ATCC)';
const TFO = 'Training Finance Officer (TFO)';
const TCOM_TITLE: Record<string, string> = {
  chairman: TCC, chair: TCC, tcc: TCC, 'training committee chairman': TCC,
  'assistant chairman': ATCC, 'assistant chair': ATCC, atcc: ATCC, 'assistant training committee chairman': ATCC,
  'finance officer': TFO, tfo: TFO, 'training finance officer': TFO,
};
const roleTitle = (p: Post) => (p.body === 'tcomm' ? TCOM_TITLE[nameKey(p.role)] ?? p.role : p.role);

// "ExeCom President, 2025–2027 (current)": the term shows for current posts too (owner ask 2026-12-17).
function postLabel(p: Post): string {
  const term = p.term ? `, ${p.term}` : '';
  const post = `${BODY[p.body] ?? p.body} ${roleTitle(p)}${term}`;
  return p.current ? `${post} (current)` : post;
}

function item(e: CalendarEvent, note?: string): EventItem {
  return { id: eventId(e), title: e.title, date: dateLabel(e.start, e.end), to: eventPath(e), ...(note ? { note } : {}) };
}

// Per account: who attended which session (TCom's tick), and spoke where.
function byEvent(s: ContributionSources) {
  const events = new Map(s.events.filter((e) => !e.removed).map((e) => [eventId(e), e]));
  const trained = new Map<string, EventItem[]>();
  const speaker = new Map<string, EventItem[]>();
  for (const p of s.participants) {
    const e = events.get(p.eventId);
    if (p.uid && p.attended && e) push(trained, p.uid, item(e));
  }
  for (const e of events.values()) {
    for (const r of rowsFromForm(e.speakers)) if (typeof r.uid === 'string' && r.uid) push(speaker, r.uid, item(e, String(r.topic ?? '')));
  }
  // All history newest first (owner ask 2026-12-17).
  const startOf = (id: string) => events.get(id)?.start ?? '';
  for (const m of [trained, speaker]) for (const list of m.values()) list.sort((a, b) => startOf(b.id).localeCompare(startOf(a.id)));
  return { trained, speaker };
}

// A Leadership row without a linked account: the one account with that name, else the one whose name holds every
// word of it ("Admer Dablio" → "Admer Rey Dablio"). Two candidates: nobody's, never guessed.
function ownerByName(users: { uid: string; name: string }[], name: string): string {
  const words = (s: string) => nameKey(s).split(' ').filter(Boolean);
  const exact = users.filter((u) => nameKey(u.name) === nameKey(name) && name.trim());
  if (exact.length) return exact.length === 1 ? exact[0].uid : '';
  const want = words(name);
  if (want.length < 2) return '';
  const loose = users.filter((u) => { const have = new Set(words(u.name)); return want.every((w) => have.has(w)); });
  return loose.length === 1 ? loose[0].uid : '';
}

export function contributions(users: { uid: string; name: string }[], s: ContributionSources): Map<string, Contributions> {
  const { trained, speaker } = byEvent(s);
  const linked = new Map<string, string[]>();
  const roles = new Map<string, RoleItem[]>();
  for (const p of s.posts) {
    const uid = p.uid || ownerByName(users, p.name);
    if (!uid) continue;
    push(linked, uid, postLabel(p));
    push(roles, uid, { org: BODY[p.body] ?? p.body, title: roleTitle(p), term: p.term, current: p.current });
  }
  return new Map(users.map((u) => [u.uid, {
    posts: linked.get(u.uid) ?? [], roles: roles.get(u.uid) ?? [], experience: LEVEL.get(s.experience.get(u.uid) ?? '') ?? '—',
    trained: trained.get(u.uid) ?? [], speaker: speaker.get(u.uid) ?? [],
  }]));
}

// Until Leadership is entered in the editor, the posts the Leadership page shows by default (terms where known).
const BODY_OF: Record<string, string> = { 'Executive Committee': 'execom', 'Training Committee': 'tcomm', 'Board of Trustees': 'bot', 'Appointed officers': 'appointed' };
export function defaultPosts(blocks: { type: string; eyebrow?: string; items?: unknown }[]): Post[] {
  return blocks.flatMap((b) => {
    const body = b.type === 'people' ? BODY_OF[b.eyebrow ?? ''] : undefined;
    if (!body || !Array.isArray(b.items)) return [];
    return (b.items as { role?: string; name?: string; term?: string }[]).map((i) => ({ name: i.name ?? '', role: i.role ?? '', body, term: i.term ?? '', current: true }));
  });
}
