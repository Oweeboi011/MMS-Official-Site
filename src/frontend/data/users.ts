// Account rows for the admin Accounts page. Plain data: no Firebase here.
import { csvRows } from '../lib/csv';
import { emailKey, nameKey } from './duplicateAccounts';
import { batchLabel, missingAccountDetails, NO_MEMBERSHIP, stageLabel, type Membership } from './membership';
export interface UserRow { uid: string; email: string; name: string; nickname?: string; role: string; createdAt: number; addedBy: string; canEmailMembers: boolean; groups: string[]; membership?: Membership }

export const missingOf = (u: UserRow) => missingAccountDetails(u.name, u.email, u.membership ?? NO_MEMBERSHIP);

export const joinedLabel = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' }) : '—');

// "Added by" holds a uid (an admin made the account), 'self' (they signed up) or a script label.
export function addedByLabel(user: UserRow, all: UserRow[]): string {
  if (!user.addedBy || user.addedBy === 'self') return 'Signed up themselves';
  const who = all.find((u) => u.uid === user.addedBy);
  return who ? who.name || who.email : user.addedBy;
}


// Search box: email, name, membership number or batch ("2015", "Batch 2015").
export function searchUsers(rows: UserRow[], q: string): UserRow[] {
  const text = q.trim().toLowerCase();
  if (!text) return rows;
  return rows.filter((u) => {
    const m = u.membership ?? NO_MEMBERSHIP;
    return [u.email, u.name, u.nickname ?? '', m.memberNo, `batch ${batchLabel(m)}`].join(' ').toLowerCase().includes(text);
  });
}

export const usersCsv = (rows: UserRow[]) => csvRows([
  ['Name', 'Nickname', 'Email', 'Role', 'Groups', 'Account type', 'Stage', 'Batch', 'Membership no.', 'Joined', 'Missing details'],
  ...rows.map((u) => {
    const m = u.membership ?? NO_MEMBERSHIP;
    return [u.name, u.nickname ?? '', u.email, u.role, u.groups.join('; '), m.accountType, stageLabel(m), batchLabel(m), m.memberNo, joinedLabel(u.createdAt), missingOf(u).join('; ')];
  }),
]);

// Before adding an account: an existing one with the same email (Gmail dots and +tags ignored) or the same full name.
export function existingMatch(rows: UserRow[], email: string, name: string): UserRow | undefined {
  const e = email.includes('@') ? emailKey(email) : '';
  const n = nameKey(name);
  return rows.find((u) => (e && u.email.includes('@') && emailKey(u.email) === e) || (n.includes(' ') && nameKey(u.name) === n));
}

// The Show filter: role, flags, committee or no committee, and stage.
export function userFilter(key: string, dupes: Map<string, string>, missing: Map<string, string[]>): (u: UserRow) => boolean {
  if (!key) return () => true;
  if (key.startsWith('group:')) return (u) => u.groups.includes(key.slice(6));
  if (key.startsWith('stage:')) return (u) => stageLabel(u.membership ?? NO_MEMBERSHIP) === key.slice(6);
  const flags: Record<string, (u: UserRow) => boolean> = {
    dupes: (u) => dupes.has(u.uid), missing: (u) => missing.has(u.uid), nogroup: (u) => !u.groups.length,
    member: (u) => u.role !== 'admin' && u.role !== 'contributor', // Standard, as the tile counts
  };
  return flags[key] ?? ((u) => u.role === key);
}
