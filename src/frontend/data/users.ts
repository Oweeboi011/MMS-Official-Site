// Account rows for the admin Accounts page. Plain data: no Firebase here.
import { csvRows } from '../lib/csv';
import { emailKey, nameKey } from './duplicateAccounts';
import { batchLabel, missingAccountDetails, NO_MEMBERSHIP, stageLabel, type Membership } from './membership';
export interface UserRow { uid: string; email: string; name: string; nickname?: string; role: string; createdAt: number; addedBy: string; canEmailMembers: boolean; groups: string[]; membership?: Membership }

export const missingOf = (u: UserRow) => missingAccountDetails(u.name, u.email, u.membership ?? NO_MEMBERSHIP);

// The account detail's step badges: which missing details sit under Account and which under Membership.
export interface StepCount { filled: number; total: number; missing: string[] }
const ACCOUNT_FIELDS = ['name', 'email'];
function membershipFields(u: UserRow): string[] {
  const m = u.membership ?? NO_MEMBERSHIP;
  if (m.accountType !== 'member') return ['account type'];
  return ['account type', 'membership stage', 'batch year', ...(m.stage === 'full' ? ['membership number'] : [])];
}
function countOf(fields: string[], missing: string[]): StepCount {
  const here = missing.filter((f) => fields.includes(f));
  return { filled: fields.length - here.length, total: fields.length, missing: here };
}
export function detailSteps(u: UserRow): { account: StepCount; membership: StepCount } {
  const missing = missingOf(u);
  return { account: countOf(ACCOUNT_FIELDS, missing), membership: countOf(membershipFields(u), missing) };
}

// Accounts table order: name, newest or oldest account, or role (admins, contributors, standard; then name).
export const USER_SORTS = [['name', 'Name'], ['newest', 'Newest account'], ['oldest', 'Oldest account'], ['role', 'Role']] as const;
export type UserSort = (typeof USER_SORTS)[number][0];
const ROLE_RANK: Record<string, number> = { admin: 0, contributor: 1 };
const byName = (a: UserRow, b: UserRow) => (a.name || a.email).localeCompare(b.name || b.email);
const SORTERS: Record<UserSort, (a: UserRow, b: UserRow) => number> = {
  name: byName,
  newest: (a, b) => b.createdAt - a.createdAt || byName(a, b),
  oldest: (a, b) => (a.createdAt || Infinity) - (b.createdAt || Infinity) || byName(a, b),
  role: (a, b) => (ROLE_RANK[a.role] ?? 2) - (ROLE_RANK[b.role] ?? 2) || byName(a, b),
};
export const sortUsers = (rows: UserRow[], by: UserSort): UserRow[] => [...rows].sort(SORTERS[by]);

// From Firebase Auth via listSignInInfo (Users #10); not stored on the users doc.
export interface SignInInfo { uid: string; lastSignIn: number; methods: string[]; verified: boolean; disabled: boolean }
const lastLabel = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' }) : 'never');
export function signInLabel(i: SignInInfo | undefined): string {
  if (!i) return '';
  return [`Last sign-in ${lastLabel(i.lastSignIn)}`, i.methods.join(' or '), i.verified ? '' : 'email not verified'].filter(Boolean).join(' · ');
}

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

function yesNo(v: boolean | undefined): string {
  if (v === undefined) return '';
  return v ? 'yes' : 'no';
}
export const usersCsv = (rows: UserRow[], signIns = new Map<string, SignInInfo>()) => csvRows([
  ['Name', 'Nickname', 'Email', 'Role', 'Groups', 'Account type', 'Stage', 'Batch', 'Membership no.', 'Joined', 'Missing details', 'Last sign-in', 'Sign-in method', 'Email verified', 'Sign-in disabled'],
  ...rows.map((u) => {
    const m = u.membership ?? NO_MEMBERSHIP;
    const s = signIns.get(u.uid);
    return [u.name, u.nickname ?? '', u.email, u.role, u.groups.join('; '), m.accountType, stageLabel(m), batchLabel(m), m.memberNo, joinedLabel(u.createdAt), missingOf(u).join('; '),
      s ? lastLabel(s.lastSignIn) : '', s?.methods.join('; ') ?? '', yesNo(s?.verified), yesNo(s?.disabled)];
  }),
]);

// Before adding an account: an existing one with the same email (Gmail dots and +tags ignored) or the same full name.
export function existingMatch(rows: UserRow[], email: string, name: string): UserRow | undefined {
  const e = email.includes('@') ? emailKey(email) : '';
  const n = nameKey(name);
  return rows.find((u) => (e && u.email.includes('@') && emailKey(u.email) === e) || (n.includes(' ') && nameKey(u.name) === n));
}

// Guests never get a batch or membership number, so they are left out of these counts.
const isTaggable = (u: UserRow) => u.membership?.accountType !== 'guest';

// The Show filter: role, flags, committee or no committee, and stage.
export function userFilter(key: string, dupes: Map<string, string>, missing: Map<string, string[]>, signIns = new Map<string, SignInInfo>()): (u: UserRow) => boolean {
  if (!key) return () => true;
  if (key.startsWith('group:')) return (u) => u.groups.includes(key.slice(6));
  if (key.startsWith('batch:')) return (u) => String(u.membership?.memberSince ?? '') === key.slice(6);
  if (key.startsWith('stage:')) return (u) => stageLabel(u.membership ?? NO_MEMBERSHIP) === key.slice(6);
  const flags: Record<string, (u: UserRow) => boolean> = {
    dupes: (u) => dupes.has(u.uid), missing: (u) => missing.has(u.uid), nogroup: (u) => !u.groups.length,
    member: (u) => u.role !== 'admin' && u.role !== 'contributor', // Standard, as the tile counts
    // Sign-in flags need listSignInInfo; an account with no sign-in record at all (placeholder) isn't "never signed in" here.
    disabled: (u) => signIns.get(u.uid)?.disabled === true, neversigned: (u) => signIns.get(u.uid)?.lastSignIn === 0,
    unverified: (u) => signIns.get(u.uid)?.verified === false,
    members: (u) => u.membership?.accountType === 'member',
    nobatch: (u) => isTaggable(u) && !u.membership?.memberSince,
    nonumber: (u) => isTaggable(u) && !u.membership?.memberNo,
  };
  return flags[key] ?? ((u) => u.role === key);
}


export interface BatchCount { batch: string; accounts: number; noNumber: number }

// Accounts per batch year (newest first), then "No batch" last; guests left out.
export function batchCounts(rows: readonly UserRow[]): BatchCount[] {
  const by = new Map<string, BatchCount>();
  for (const u of rows.filter(isTaggable)) {
    const batch = u.membership?.memberSince ? String(u.membership.memberSince) : '';
    const row = by.get(batch) ?? { batch, accounts: 0, noNumber: 0 };
    row.accounts += 1;
    if (!u.membership?.memberNo) row.noNumber += 1;
    by.set(batch, row);
  }
  return [...by.values()].sort((a, b) => (a.batch ? 0 : 1) - (b.batch ? 0 : 1) || b.batch.localeCompare(a.batch));
}
