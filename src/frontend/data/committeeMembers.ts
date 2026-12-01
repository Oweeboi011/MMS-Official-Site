// Committee membership from the account list: who holds a group, and who could be added to it. Plain data.
import type { Group } from './contentRights';
import type { UserRow } from './users';

const byName = (a: UserRow, b: UserRow) => (a.name || a.email).localeCompare(b.name || b.email);

export const membersOf = (users: UserRow[], group: Group): UserRow[] => users.filter((u) => u.groups.includes(group)).sort(byName);

// Everyone with an account who is not in the group yet.
export const nonMembersOf = (users: UserRow[], group: Group): UserRow[] => users.filter((u) => !u.groups.includes(group)).sort(byName);
