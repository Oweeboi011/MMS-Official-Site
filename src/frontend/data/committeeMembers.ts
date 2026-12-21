// Committee membership from the account list: who holds a group, and who could be added to it. Plain data.
import { csvRows } from '../lib/csv';
import { GROUPS, type Group } from './contentRights';
import { NO_MEMBERSHIP, batchLabel, isPlaceholderEmail } from './membership';
import type { UserRow } from './users';

const byName = (a: UserRow, b: UserRow) => (a.name || a.email).localeCompare(b.name || b.email);

export const membersOf = (users: UserRow[], group: Group): UserRow[] => users.filter((u) => u.groups.includes(group)).sort(byName);

// Everyone with an account who is not in the group yet.
const nonMembersOf = (users: UserRow[], group: Group): UserRow[] => users.filter((u) => !u.groups.includes(group)).sort(byName);

// Picker for adding someone: placeholder roster accounts can't sign in, so they're left out; MMS members come first.
export function addCandidates(users: UserRow[], group: Group, text: string): { members: UserRow[]; others: UserRow[] } {
  const q = text.trim().toLowerCase();
  const pool = nonMembersOf(users, group).filter((u) => !isPlaceholderEmail(u.email) && (!q || `${u.name} ${u.nickname ?? ''} ${u.email}`.toLowerCase().includes(q)));
  const isMember = (u: UserRow) => u.membership?.accountType === 'member';
  return { members: pool.filter(isMember), others: pool.filter((u) => !isMember(u)) };
}

export const committeesCsv = (users: UserRow[]) => csvRows([
  ['Committee', 'Name', 'Email', 'Batch', 'MMS member'],
  ...GROUPS.flatMap(([group, label]) => membersOf(users, group).map((u) => {
    const m = u.membership ?? NO_MEMBERSHIP;
    return [label, u.name, u.email, batchLabel(m), m.accountType === 'member' ? 'yes' : 'no'];
  })),
]);
