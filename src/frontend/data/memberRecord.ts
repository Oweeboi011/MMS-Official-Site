import { GROUPS } from './contentRights';
import type { MyClimb } from './myClimbs';

// One member's Open Climbs record at a glance (old app MemberProfile), from their registrations.
export interface ClimbStats { joined: number; open: number; cancelled: number; noShows: number; paid: number }

export function climbStats(rows: MyClimb[]): ClimbStats {
  const count = (statuses: string[], noShow?: boolean) => rows.filter((r) => statuses.includes(r.status) && (noShow === undefined || r.noShow === noShow)).length;
  return {
    joined: count(['confirmed'], false),
    open: count(['pending', 'waitlisted']),
    cancelled: count(['cancelled', 'rejected']),
    noShows: count(['confirmed'], true),
    paid: rows.reduce((t, r) => t + r.paid, 0),
  };
}

// Site role plus officer groups, e.g. "Admin · ExeCom".
export function roleLabel(role: string, groups: string[]): string {
  const names = GROUPS.filter(([key]) => groups.includes(key)).map(([, name]) => name);
  return [role === 'admin' ? 'Admin' : 'Standard', ...names].join(' · ');
}
