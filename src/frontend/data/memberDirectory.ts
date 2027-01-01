// Members directory (owner ask 2026-12-03): every account with its role, membership, climbs joined and climbs it
// led as an officer. Plain data: the page loads users, registrations and climbs, this joins them.
import { csvRows } from '../lib/csv';
import { GROUPS } from './contentRights';
import type { Contributions, RoleItem } from './memberContributions';
import { duplicateReasons } from './duplicateAccounts';
import { batchLabel, isPlaceholderEmail, NO_MEMBERSHIP, stageLabel } from './membership';
import { roleLabel } from './memberRecord';
import { toMyClimb, type MyClimb } from './myClimbs';
import { missingOf, type UserRow } from './users';

interface OfficerClimb { climbId: string; title: string; date: string; role: string; kind: string; at: number } // at: start ms, 0 unknown
// A climb someone was on, with its type (Minor, Major, Special, Training; '' when not set) and start ms (0 unknown).
type JoinedClimb = MyClimb & { kind: string; at: number };
// A calendar activity's ISO start day as ms in Manila (0 when unknown), so climbs and activities compare.
export const eventAt = (start?: string) => (start ? new Date(`${start}T00:00:00+08:00`).getTime() || 0 : 0);
// One climb as the directory needs it: its date (label override, else start to end) and linked officers.
export interface DirectoryClimb { id: string; title: string; dateLabel: string; start?: Date; end?: Date; officers: { uid: string; role: string }[]; cancelled?: boolean; kind?: string }
interface DirectoryRow {
  uid: string; name: string; nickname: string; email: string; role: string; committee: string; stage: string; batch: string; memberNo: string; member: boolean; since: number; // account created
  joined: JoinedClimb[]; officerOn: OfficerClimb[]; missing: string[]; // account details to fill in (missingAccountDetails)
  placeholder: boolean; dupe: string; // imported, never signed in (.invalid email) · why it looks like a duplicate
  active: boolean; // a recorded climb or activity in the last 12 months (owner 2026-12-21)
}
export type FullRow = DirectoryRow & Contributions;
export const profilePath = (uid: string) => `/admin/members/${encodeURIComponent(uid)}`;
const NONE: Contributions = { posts: [], roles: [], experience: '—', trained: [], outreach: [], speaker: [], served: [], remaining: [] };

const dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });
function dateOf(c: DirectoryClimb) {
  if (c.dateLabel || !c.start) return c.dateLabel;
  return dayFmt.formatRange(c.start, c.end && c.end > c.start ? c.end : c.start);
}

// Joined = confirmed, came (not a no-show) and the climb is over; a climb with no saved doc (old data) counts.
export function buildDirectory(users: UserRow[], regs: { userId: string; climb: MyClimb }[], climbs: DirectoryClimb[], more = new Map<string, Contributions>(), now = new Date()): FullRow[] {
  const byId = new Map(climbs.map((c) => [c.id, c]));
  const over = (id: string) => {
    const c = byId.get(id);
    const last = c?.end ?? c?.start;
    return !last || last < now;
  };
  const startOf = (id: string) => byId.get(id)?.start?.getTime() ?? 0;
  const kindOf = (id: string) => { const k = byId.get(id)?.kind?.toLowerCase() ?? ''; return k ? k[0].toUpperCase() + k.slice(1) : ''; };
  const regsOf = new Map<string, MyClimb[]>();
  for (const r of regs) {
    if (r.climb.status === 'confirmed' && !r.climb.noShow && over(r.climb.climbId)) regsOf.set(r.userId, [...(regsOf.get(r.userId) ?? []), r.climb]);
  }
  const ledBy = new Map<string, OfficerClimb[]>();
  for (const c of climbs) {
    for (const o of c.officers) {
      if (o.uid) ledBy.set(o.uid, [...(ledBy.get(o.uid) ?? []), { climbId: c.id, title: c.title, date: dateOf(c), role: o.role, kind: kindOf(c.id), at: startOf(c.id) }]);
    }
  }
  // Officers rarely register for the climb they lead: a led climb that took place counts as joined too.
  const withLed = (uid: string) => {
    const regsHere = regsOf.get(uid) ?? [];
    const onIt = new Set(regsHere.map((r) => r.climbId));
    const led = (ledBy.get(uid) ?? []).filter((o) => !onIt.has(o.climbId) && over(o.climbId) && !byId.get(o.climbId)?.cancelled && onIt.add(o.climbId))
      .map((o) => ({ ...toMyClimb(`led-${o.climbId}`, { climbId: o.climbId, climbTitle: o.title, status: 'confirmed' }), date: o.date }));
    return [...regsHere, ...led].map((c): JoinedClimb => ({ ...c, kind: kindOf(c.climbId), at: startOf(c.climbId) }));
  };
  // Newest climb first (owner ask 2026-12-17); climbs with no date go last.
  const newest = <T extends { climbId: string }>(list: T[] = []) => [...list].sort((a, b) => startOf(b.climbId) - startOf(a.climbId));
  const dupes = duplicateReasons(users);
  const since = new Date(now); since.setFullYear(since.getFullYear() - 1);
  const recent = (at: number) => at >= since.getTime() && at <= now.getTime();
  return users.map((u) => {
    const m = u.membership ?? NO_MEMBERSHIP;
    const joined = newest(withLed(u.uid));
    const extra = more.get(u.uid) ?? NONE;
    return {
      uid: u.uid, name: u.name || u.email || u.uid, nickname: u.nickname ?? '', email: u.email, role: roleLabel(u.role, []), since: u.createdAt,
      committee: GROUPS.filter(([k]) => u.groups.includes(k)).map(([, n]) => n).join(', ') || '—',
      stage: stageLabel(m), batch: batchLabel(m), memberNo: m.accountType === 'member' ? m.memberNo : '', member: m.accountType === 'member',
      joined, officerOn: newest(ledBy.get(u.uid)), missing: missingOf(u), ...extra,
      active: joined.some((c) => recent(c.at)) || [...extra.trained, ...extra.outreach, ...extra.speaker].some((e) => recent(eventAt(e.start))),
      placeholder: isPlaceholderEmail(u.email), dupe: dupes.get(u.uid) ?? '',
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export type DirectoryView = 'all' | 'active' | 'members' | 'officers' | 'committee' | 'speakers' | 'trainees' | 'missing' | 'placeholder' | 'dupes';
export interface DirectoryFilter { text: string; view: DirectoryView; batch?: string; stage?: string }
const IN_VIEW: Record<DirectoryView, (r: FullRow) => boolean> = {
  all: () => true, active: (r) => r.active, members: (r) => r.member, officers: (r) => r.officerOn.length > 0,
  committee: (r) => r.committee !== '—' || r.posts.length > 0, speakers: (r) => r.speaker.length > 0, trainees: (r) => r.trained.length > 0,
  missing: (r) => r.missing.length > 0, placeholder: (r) => r.placeholder, dupes: (r) => Boolean(r.dupe),
};

export function filterDirectory(rows: FullRow[], f: DirectoryFilter): FullRow[] {
  const q = f.text.trim().toLowerCase();
  return rows.filter((r) => IN_VIEW[f.view](r) && (!f.batch || r.batch === f.batch) && (!f.stage || r.stage === f.stage) && (!q || [r.name, r.nickname, r.email, r.member ? r.batch : '', r.memberNo, r.committee, ...r.posts].join(' ').toLowerCase().includes(q)));
}

// Batch and stage choices for the filters, from the rows themselves.
export const directoryChoices = (rows: FullRow[]) => ({
  batches: [...new Set(rows.filter((r) => r.member && r.batch !== '—').map((r) => r.batch))].sort().reverse(),
  stages: [...new Set(rows.filter((r) => r.member).map((r) => r.stage))].sort(),
});

// The newest climb someone joined (joined is newest first).
export const lastClimb = (r: Pick<FullRow, 'joined'>) => r.joined[0]?.date ?? '';

const titles = (items: { title: string }[]) => items.map((c) => c.title).join('; ');
export const directoryCsv = (rows: FullRow[]) => csvRows([
  ['Name', 'Nickname', 'Email', 'Site role', 'Committee', 'Organization posts', 'Stage', 'Batch', 'Membership no.', 'Experience', 'Climbs joined', 'Joined climbs', 'Officer on', 'Officer climbs',
    'Training attended', 'Speaker at', 'Event teams', 'Missing details', 'Active (12 months)'],
  ...rows.map((r) => [r.name, r.nickname, r.email, r.role, r.committee, r.posts.join('; '), r.stage, r.batch, r.memberNo, r.experience, r.joined.length, titles(r.joined),
    r.officerOn.length, r.officerOn.map((c) => `${c.role}: ${c.title}`).join('; '), titles(r.trained), r.speaker.map((e) => [e.title, e.note].filter(Boolean).join(': ')).join('; '), r.served.map((e) => [e.title, e.note].filter(Boolean).join(': ')).join('; '), r.missing.join('; '), r.active ? 'Yes' : 'No']),
]);

// "Lead ×3 · Sweep ×1": what someone has done on climbs, most often first.
export const roleSummary = (led: { role: string }[]) => tally(led.map((c) => c.role));
export const kindSummary = (list: { kind: string }[]) => tally(list.map((c) => c.kind));

// "Lead ×2 · Sweep ×1": most often first, blanks left out.
function tally(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([r, n]) => `${r} ×${n}`).join(' · ');
}

// Posts, current first, plus any committee they're in that no post names (a TCom member with no Leadership row).
export function committeeRoles(r: Pick<FullRow, 'committee' | 'roles'>): RoleItem[] {
  const groups = r.committee === '—' ? [] : r.committee.split(', ');
  const extra = groups.filter((g) => !r.roles.some((x) => x.org === g && x.current)).map((g): RoleItem => ({ org: g, title: 'Member', term: '', current: true }));
  return [...r.roles, ...extra].sort((a, b) => Number(b.current) - Number(a.current) || b.term.localeCompare(a.term));
}

// The badge on someone's photo: the ExeCom President first, then BOT, ExeCom, TCom (owner ask 2026-12-17).
export type RoleBadge = 'president' | 'bot' | 'execom' | 'tcom';
export const BADGE_LABEL: Record<RoleBadge, string> = { president: 'MMS President', bot: 'BOT', execom: 'ExeCom', tcom: 'TCom' };
export function roleBadge(r: Pick<FullRow, 'committee' | 'roles'>): RoleBadge | null {
  if (r.roles.some((x) => x.org === 'ExeCom' && x.title === 'President' && x.current)) return 'president';
  const groups = r.committee.split(', ');
  return (['bot', 'execom', 'tcom'] as const).find((g) => groups.includes(BADGE_LABEL[g])) ?? null;
}
