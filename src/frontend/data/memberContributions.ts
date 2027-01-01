// Members directory, beyond climbs (owner ask 2026-12-05): committees, organization posts, experience, training attended,
// and talks given. Plain data: the page loads each source, this joins them per account.
import type { CalendarEvent } from '../lib/monthGrid';
import { dateLabel } from './entryBlocks';
import { eventStaff, eventTeam } from './eventPage';
import { eventId } from './eventRsvp';
import { eventPath } from './eventPaths';
import { LEVELS } from './memberDetails';
import { rowsFromForm } from './records';
import { subpageContent } from './subpages';
import type { Membership } from './membership';
import { yearSessions } from './traineeTracker';
import { leadershipRoleTitle, leadershipTermStatus } from './leadershipRoles';

export interface EventItem { id: string; title: string; date: string; to: string; note?: string; start?: string } // start: ISO day, for 'active'
export interface Post { name: string; role: string; body: string; term: string; current: boolean; uid?: string; batch?: string; incoming?: boolean }
export interface ContributionSources {
  events: CalendarEvent[]; // the calendar: titles, dates and speakers
  participants: { eventId: string; uid: string; attended: boolean }[];
  staffAttended?: { eventId: string; uid: string }[]; // officers and speakers ticked on a training
  experience: Map<string, string>; // uid → level the member gave on My details
  posts: Post[]; // Leadership (current and past) and committee heads, linked only by account ID
}
// One post, split for the profile: "President" at "ExeCom", 2025–2027, current.
export interface RoleItem { org: string; title: string; term: string; current: boolean }
export interface Contributions { posts: string[]; roles: RoleItem[]; experience: string; trained: EventItem[]; outreach: EventItem[]; speaker: EventItem[]; served: EventItem[]; remaining: EventItem[] }

const BODY: Record<string, string> = { execom: 'ExeCom', tcomm: 'TCom', bot: 'BOT', appointed: 'MMS' }; // appointed: auditor, tribe reps
const LEVEL = new Map<string, string>(LEVELS);
const nameKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const push = <T>(m: Map<string, T[]>, k: string, v: T) => m.set(k, [...(m.get(k) ?? []), v]);
const roleTitle = (p: Post) => leadershipRoleTitle(p.body, p.role);
const orgOf = (p: Post) => (p.body === 'batch' ? `Batch ${p.batch ?? ''}`.trim() : BODY[p.body] ?? p.body);
const roleItem = (p: Post): RoleItem => ({ org: orgOf(p), title: p.incoming ? `Incoming ${roleTitle(p)}` : roleTitle(p), term: p.term, current: p.current });

// What each body does, in plain words (MMS 2003 Constitution and By-Laws; appointed: Executive Orders).
export const ORG_ABOUT: Record<string, string> = {
  ExeCom: 'The officers who run MMS: President, Vice-President, Treasurer, Secretary and PRO, elected every two years.',
  TCom: 'The Training Committee: runs recruitment and the Basic Mountaineering Course, and reports to the President.',
  BOT: 'The Board of Trustees: five trustees who set MMS policy through Board Resolutions and approve the officers’ plans.',
  MMS: 'Appointed by Executive Order for a set task, such as auditing the books or representing a tribe.',
};

// "ExeCom President, 2025–2027 (current)": the term shows for current posts too (owner ask 2026-12-17).
function postLabel(p: Post): string {
  const term = p.term ? `, ${p.term}` : '';
  const post = `${orgOf(p)} ${roleTitle(p)}${term}`;
  if (p.incoming) return `${post} (incoming)`;
  return p.current ? `${post} (current)` : post;
}

// Calendar data stores the key ('outreach'); pages show the label ('Outreach').
export const isOutreach = (kind?: string) => kind?.toLowerCase() === 'outreach';

function item(e: CalendarEvent, note?: string): EventItem {
  return { id: eventId(e), title: e.title, date: dateLabel(e.start, e.end), to: eventPath(e), start: e.start, ...(note ? { note } : {}) };
}

// Ticked attendance per account, training sessions apart from outreach.
function attendance(participants: ContributionSources['participants'], events: Map<string, CalendarEvent>) {
  const trained = new Map<string, EventItem[]>();
  const outreach = new Map<string, EventItem[]>();
  for (const p of participants) {
    const e = events.get(p.eventId);
    if (p.uid && p.attended && e) push(isOutreach(e.kind) ? outreach : trained, p.uid, item(e));
  }
  return { trained, outreach };
}

// Trainee sessions plus those attended as an officer or speaker still listed on the event; one session counts once.
function withStaff(roster: Map<string, EventItem[]>, ticks: { eventId: string; uid: string }[], events: Map<string, CalendarEvent>) {
  const all = new Map(roster);
  for (const t of ticks) {
    const e = events.get(t.eventId);
    if (!e || isOutreach(e.kind) || all.get(t.uid)?.some((x) => x.id === t.eventId)) continue;
    const role = eventStaff(e).find((p) => p.uid === t.uid)?.role;
    if (role) push(all, t.uid, item(e, role));
  }
  return all;
}

// Event teams, by account: one item per event, with every role and shift the person has there.
function servedAt(events: Iterable<CalendarEvent>) {
  const served = new Map<string, EventItem[]>();
  for (const e of events) {
    const roles = new Map<string, string[]>();
    for (const p of eventTeam(e)) if (p.uid) push(roles, p.uid, [p.role, p.shift].filter(Boolean).join(' · '));
    for (const [uid, list] of roles) push(served, uid, item(e, list.join('; ')));
  }
  return served;
}

// Per account: who attended which session (TCom's tick), joined which outreach, spoke where and served on which event team.
function byEvent(s: ContributionSources) {
  const events = new Map(s.events.filter((e) => !e.removed).map((e) => [eventId(e), e]));
  const { trained: asTrainee, outreach } = attendance(s.participants, events);
  const trained = withStaff(asTrainee, s.staffAttended ?? [], events);
  const speaker = new Map<string, EventItem[]>();
  for (const e of events.values()) {
    for (const r of rowsFromForm(e.speakers)) if (typeof r.uid === 'string' && r.uid) push(speaker, r.uid, item(e, String(r.topic ?? '')));
  }
  const served = servedAt(events.values());
  // All history newest first (owner ask 2026-12-17).
  const startOf = (id: string) => events.get(id)?.start ?? '';
  for (const m of [trained, outreach, speaker, served]) for (const list of m.values()) list.sort((a, b) => startOf(b.id).localeCompare(startOf(a.id)));
  return { asTrainee, trained, outreach, speaker, served };
}

// Trainees: the required BMCM sessions of their batch year (this year if unset) not yet attended, soonest first.
function remainingFor(m: Membership | undefined, events: CalendarEvent[], attended: EventItem[], now: Date): EventItem[] {
  if (m?.stage !== 'trainee') return [];
  const done = new Set(attended.map((e) => e.id));
  const today = now.toISOString().slice(0, 10);
  return yearSessions(events, String(m.memberSince ?? now.getFullYear())).filter((e) => e.required && !done.has(eventId(e)))
    .map((e) => item(e, (e.end || e.start) < today ? 'Missed' : 'Coming up'));
}

export function contributions(users: { uid: string; name: string; membership?: Membership }[], s: ContributionSources, now = new Date()): Map<string, Contributions> {
  const { asTrainee, trained, outreach, speaker, served } = byEvent(s);
  const linked = new Map<string, string[]>();
  const roles = new Map<string, RoleItem[]>();
  for (const p of s.posts) {
    const uid = p.uid ?? '';
    if (!uid) continue;
    push(linked, uid, postLabel(p));
    push(roles, uid, roleItem(p));
  }
  return new Map(users.map((u) => [u.uid, {
    posts: linked.get(u.uid) ?? [], roles: roles.get(u.uid) ?? [], experience: LEVEL.get(s.experience.get(u.uid) ?? '') ?? '—',
    trained: trained.get(u.uid) ?? [], outreach: outreach.get(u.uid) ?? [], speaker: speaker.get(u.uid) ?? [], served: served.get(u.uid) ?? [],
    remaining: remainingFor(u.membership, s.events, asTrainee.get(u.uid) ?? [], now),
  }]));
}

// Until Leadership is entered in the editor, the posts the Leadership page shows by default (terms where known).
const BODY_OF: Record<string, string> = { 'Executive Committee': 'execom', 'Training Committee': 'tcomm', 'Board of Trustees': 'bot', 'Appointed officers': 'appointed' };
export function defaultPosts(blocks: { type: string; eyebrow?: string; items?: unknown }[]): Post[] {
  return blocks.flatMap((b) => {
    const body = b.type === 'people' ? BODY_OF[b.eyebrow ?? ''] : undefined;
    if (!body || !Array.isArray(b.items)) return [];
    return (b.items as { role?: string; name?: string; term?: string; uid?: string }[]).map((i) => ({ name: i.name ?? '', role: i.role ?? '', body, term: i.term ?? '', current: true, ...(i.uid ? { uid: i.uid } : {}) }));
  });
}

// Leadership posts: the live list when there is one, else the page's default list. Never mixed.
// Profiles pass incoming: a post whose term hasn't started shows as "Incoming …" instead of vanishing (the Leadership page leaves it out).
export function leadershipPosts(docs: Record<string, unknown>[] | null | undefined, { incoming = false } = {}): Post[] {
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const posts = docs?.length
    ? docs.map((o) => ({ name: text(o.name), role: text(o.role), body: text(o.body), term: text(o.term), current: o.current === true, uid: text(o.uid), batch: text(o.batch) }))
    : defaultPosts(subpageContent['/about/leadership'] ?? []);
  return posts.flatMap((post) => {
    const status = leadershipTermStatus(post.term, post.current);
    if (status === 'future') return incoming ? [{ ...post, current: true, incoming: true }] : [];
    return [{ ...post, current: status === 'current' }];
  });
}

// A linked profile only takes explicitly linked posts; name matching is for unlinked cards.
const mine = (uid: string, name: string) => (p: { uid?: string; name: string }) => uid ? p.uid === uid : !p.uid && nameKey(p.name) === nameKey(name);
export const postsOf = (posts: Post[], uid: string, name: string): RoleItem[] =>
  posts.filter(mine(uid, name)).map(roleItem).sort((a, b) => Number(b.current) - Number(a.current) || b.term.localeCompare(a.term));

// Committees this person heads (Committees list): the post, and what the committee does.
export function committeeHeads(docs: Record<string, unknown>[] | null | undefined, uid: string, name: string): { role: RoleItem; about: string }[] {
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  return (docs ?? []).filter((c) => mine(uid, name)({ uid: text(c.headUid), name: text(c.headName) }) && text(c.headName || c.headUid))
    .map((c) => ({ role: { org: text(c.title), title: text(c.headTitle) || 'Head', term: '', current: true }, about: text(c.description) }));
}

const founders = (subpageContent['/about/our-story'] ?? []).flatMap((b) =>
  b.type === 'people' && b.eyebrow === 'Founding members' ? b.items : []);
export const FOUNDER: RoleItem = { org: 'MMS', title: 'Founding member', term: '1994', current: false };
export const isFounder = (name: string, uid = '') =>
  founders.some((person) => uid ? person.uid === uid : nameKey(person.name) === nameKey(name));

// Committees on the account (users.groups) that no Leadership post already names: "TCom member".
const GROUP_ORG: Record<string, string> = { execom: 'ExeCom', tcom: 'TCom', bot: 'BOT' };
export function groupRoles(groups: string[], roles: RoleItem[]): RoleItem[] {
  const named = new Set(roles.filter((r) => r.current).map((r) => r.org));
  return groups.map((g) => GROUP_ORG[g]).filter((o): o is string => Boolean(o) && !named.has(o)).map((org) => ({ org, title: 'Member', term: '', current: true }));
}
