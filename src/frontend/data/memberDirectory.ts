// Members directory (owner ask 2026-12-03): every account with its role, membership, climbs joined and climbs it
// led as an officer. Plain data: the page loads users, registrations and climbs, this joins them.
import { csvRows } from '../lib/csv';
import { batchLabel, NO_MEMBERSHIP, stageLabel } from './membership';
import { climbStats, roleLabel } from './memberRecord';
import type { MyClimb } from './myClimbs';
import type { UserRow } from './users';

interface OfficerClimb { climbId: string; title: string; date: string; role: string }
export interface ClimbOfficers { id: string; title: string; date: string; officers: { uid: string; role: string }[] }
export interface DirectoryRow {
  uid: string; name: string; email: string; role: string; stage: string; batch: string; member: boolean;
  joined: MyClimb[]; open: number; officerOn: OfficerClimb[];
}

export function buildDirectory(users: UserRow[], regs: { userId: string; climb: MyClimb }[], climbs: ClimbOfficers[]): DirectoryRow[] {
  const regsOf = new Map<string, MyClimb[]>();
  for (const r of regs) regsOf.set(r.userId, [...(regsOf.get(r.userId) ?? []), r.climb]);
  const ledBy = new Map<string, OfficerClimb[]>();
  for (const c of climbs) {
    for (const o of c.officers) {
      if (o.uid) ledBy.set(o.uid, [...(ledBy.get(o.uid) ?? []), { climbId: c.id, title: c.title, date: c.date, role: o.role }]);
    }
  }
  return users.map((u) => {
    const mine = regsOf.get(u.uid) ?? [];
    const m = u.membership ?? NO_MEMBERSHIP;
    return {
      uid: u.uid, name: u.name || u.email || u.uid, email: u.email, role: roleLabel(u.role, u.groups),
      stage: stageLabel(m), batch: batchLabel(m), member: m.accountType === 'member',
      joined: mine.filter((r) => r.status === 'confirmed' && !r.noShow), open: climbStats(mine).open, officerOn: ledBy.get(u.uid) ?? [],
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export type DirectoryView = 'all' | 'members' | 'officers';
export interface DirectoryFilter { text: string; view: DirectoryView }

export function filterDirectory(rows: DirectoryRow[], f: DirectoryFilter): DirectoryRow[] {
  const q = f.text.trim().toLowerCase();
  return rows.filter((r) => (f.view !== 'members' || r.member) && (f.view !== 'officers' || r.officerOn.length > 0)
    && (!q || `${r.name} ${r.email}`.toLowerCase().includes(q)));
}

export const directoryCsv = (rows: DirectoryRow[]) => csvRows([
  ['Name', 'Email', 'Role', 'Stage', 'Batch', 'Climbs joined', 'Joined climbs', 'Officer on', 'Officer climbs'],
  ...rows.map((r) => [r.name, r.email, r.role, r.stage, r.batch, r.joined.length, r.joined.map((c) => c.title).join('; '),
    r.officerOn.length, r.officerOn.map((c) => `${c.role}: ${c.title}`).join('; ')]),
]);
