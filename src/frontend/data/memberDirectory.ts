// Members directory (owner ask 2026-12-03): every account with its role, membership, climbs joined and climbs it
// led as an officer. Plain data: the page loads users, registrations and climbs, this joins them.
import { csvRows } from '../lib/csv';
import { GROUPS } from './contentRights';
import type { Contributions } from './memberContributions';
import { batchLabel, NO_MEMBERSHIP, stageLabel } from './membership';
import { roleLabel } from './memberRecord';
import type { MyClimb } from './myClimbs';
import type { UserRow } from './users';

interface OfficerClimb { climbId: string; title: string; date: string; role: string }
// One climb as the directory needs it: its date (label override, else start to end) and linked officers.
export interface DirectoryClimb { id: string; title: string; dateLabel: string; start?: Date; end?: Date; officers: { uid: string; role: string }[] }
export interface DirectoryRow {
  uid: string; name: string; email: string; role: string; committee: string; stage: string; batch: string; member: boolean;
  joined: MyClimb[]; officerOn: OfficerClimb[];
}
export type FullRow = DirectoryRow & Contributions;
export const profilePath = (uid: string) => `/admin/members/${encodeURIComponent(uid)}`;
const NONE: Contributions = { posts: [], experience: '—', trained: [], speaker: [], going: [] };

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
  const regsOf = new Map<string, MyClimb[]>();
  for (const r of regs) {
    if (r.climb.status === 'confirmed' && !r.climb.noShow && over(r.climb.climbId)) regsOf.set(r.userId, [...(regsOf.get(r.userId) ?? []), r.climb]);
  }
  const ledBy = new Map<string, OfficerClimb[]>();
  for (const c of climbs) {
    for (const o of c.officers) {
      if (o.uid) ledBy.set(o.uid, [...(ledBy.get(o.uid) ?? []), { climbId: c.id, title: c.title, date: dateOf(c), role: o.role }]);
    }
  }
  return users.map((u) => {
    const m = u.membership ?? NO_MEMBERSHIP;
    return {
      uid: u.uid, name: u.name || u.email || u.uid, email: u.email, role: roleLabel(u.role, []),
      committee: GROUPS.filter(([k]) => u.groups.includes(k)).map(([, n]) => n).join(', ') || '—',
      stage: stageLabel(m), batch: batchLabel(m), member: m.accountType === 'member',
      joined: regsOf.get(u.uid) ?? [], officerOn: ledBy.get(u.uid) ?? [], ...(more.get(u.uid) ?? NONE),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export type DirectoryView = 'all' | 'members' | 'officers' | 'committee' | 'speakers' | 'trainees';
export interface DirectoryFilter { text: string; view: DirectoryView }
const IN_VIEW: Record<DirectoryView, (r: FullRow) => boolean> = {
  all: () => true, members: (r) => r.member, officers: (r) => r.officerOn.length > 0,
  committee: (r) => r.committee !== '—' || r.posts.length > 0, speakers: (r) => r.speaker.length > 0, trainees: (r) => r.trained.length > 0,
};

export function filterDirectory(rows: FullRow[], f: DirectoryFilter): FullRow[] {
  const q = f.text.trim().toLowerCase();
  return rows.filter((r) => IN_VIEW[f.view](r) && (!q || [r.name, r.email, r.member ? r.batch : '', r.committee, ...r.posts].join(' ').toLowerCase().includes(q)));
}

const titles = (items: { title: string }[]) => items.map((c) => c.title).join('; ');
export const directoryCsv = (rows: FullRow[]) => csvRows([
  ['Name', 'Email', 'Site role', 'Committee', 'Club posts', 'Stage', 'Batch', 'Experience', 'Climbs joined', 'Joined climbs', 'Officer on', 'Officer climbs',
    'Training attended', 'Speaker at', 'Events going'],
  ...rows.map((r) => [r.name, r.email, r.role, r.committee, r.posts.join('; '), r.stage, r.batch, r.experience, r.joined.length, titles(r.joined),
    r.officerOn.length, r.officerOn.map((c) => `${c.role}: ${c.title}`).join('; '), titles(r.trained), r.speaker.map((e) => [e.title, e.note].filter(Boolean).join(': ')).join('; '), titles(r.going)]),
]);
