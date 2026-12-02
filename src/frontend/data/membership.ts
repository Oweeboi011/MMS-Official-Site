// MMS membership on users/{uid}: set by admins only (rules), shown on the Profile and in Admin → Accounts.
import { manilaYear } from '../lib/manila';

export const ACCOUNT_TYPES = [['member', 'Member'], ['guest', 'Guest']] as const;
export const STAGES = [['trainee', 'Trainee'], ['probationary', 'Probationary'], ['full', 'Full-fledged member']] as const;
export const FIRST_YEAR = 1994; // MMS founded

export type AccountType = '' | (typeof ACCOUNT_TYPES)[number][0];
export type Stage = '' | (typeof STAGES)[number][0];
export interface Membership { accountType: AccountType; stage: Stage; memberSince: number | null }
export const NO_MEMBERSHIP: Membership = { accountType: '', stage: '', memberSince: null };

const pick = <T extends string>(v: unknown, options: readonly (readonly [T, string])[]): T | '' =>
  (options.find(([k]) => k === v)?.[0] ?? '');
const validYear = (y: unknown, now: Date): y is number =>
  typeof y === 'number' && Number.isInteger(y) && y >= FIRST_YEAR && y <= manilaYear(now);

export function toMembership(d: Record<string, unknown>, now: Date): Membership {
  const accountType = pick(d.accountType, ACCOUNT_TYPES);
  return {
    accountType,
    stage: accountType === 'guest' ? '' : pick(d.membershipStage, STAGES), // guests have no stage
    memberSince: accountType === 'guest' || !validYear(d.memberSince, now) ? null : d.memberSince,
  };
}

const nameOf = (key: string, options: readonly (readonly [string, string])[]) => options.find(([k]) => k === key)?.[1] ?? '';
// "Full-fledged member · since 2019", "Guest", or "Not set".
export function membershipLabel(m: Membership): string {
  if (m.accountType === 'guest') return 'Guest';
  if (m.accountType !== 'member') return 'Not set';
  return [nameOf(m.stage, STAGES) || 'Member', m.memberSince ? `since ${m.memberSince}` : ''].filter(Boolean).join(' · ');
}
