// MMS membership on users/{uid}: set by admins only (rules), shown on the Profile and in Admin → Accounts.
import { manilaYear } from '../lib/manila';

export const ACCOUNT_TYPES = [['member', 'Member'], ['guest', 'Guest']] as const;
export const STAGES = [['trainee', 'Trainee'], ['probationary', 'Probationary'], ['full', 'Full-fledged member']] as const;
export const FIRST_YEAR = 1994; // MMS founded

export type AccountType = '' | (typeof ACCOUNT_TYPES)[number][0];
export type Stage = '' | (typeof STAGES)[number][0];
// memberNo: the number on the batch's Board resolution, e.g. 24-000370 (batch year, then a running number).
export interface Membership { accountType: AccountType; stage: Stage; memberSince: number | null; memberNo: string }
export const NO_MEMBERSHIP: Membership = { accountType: '', stage: '', memberSince: null, memberNo: '' };
export const MEMBER_NO = /^\d{2}-\d{6}$/;

// Imported roster accounts with no known email get one under the reserved .invalid domain: it never delivers.
export const isPlaceholderEmail = (email: string) => /\.invalid$/i.test(email.trim());

export function missingAccountDetails(name: string, email: string, membership: Membership): string[] {
  return [
    !name.trim() && 'name',
    (!email.trim() || isPlaceholderEmail(email)) && 'email',
    !membership.accountType && 'account type',
    membership.accountType === 'member' && !membership.stage && 'membership stage',
    membership.accountType === 'member' && !membership.memberSince && 'batch year',
    membership.accountType === 'member' && membership.stage === 'full' && !membership.memberNo && 'membership number',
  ].filter((field): field is string => typeof field === 'string');
}

const pick = <T extends string>(v: unknown, options: readonly (readonly [T, string])[]): T | '' =>
  (options.find(([k]) => k === v)?.[0] ?? '');
const validYear = (y: unknown, now: Date): y is number =>
  typeof y === 'number' && Number.isInteger(y) && y >= FIRST_YEAR && y <= manilaYear(now);

// Owner 2026-12-21: everyone with a membership number is a full-fledged member, whatever stage was saved.
export const withNumberRule = (m: Membership): Membership =>
  (m.accountType !== 'guest' && m.memberNo.trim() ? { ...m, accountType: 'member', stage: 'full' } : m);

export function toMembership(d: Record<string, unknown>, now: Date): Membership {
  const accountType = pick(d.accountType, ACCOUNT_TYPES);
  return withNumberRule({
    accountType,
    stage: accountType === 'guest' ? '' : pick(d.membershipStage, STAGES), // guests have no stage
    memberSince: accountType === 'guest' || !validYear(d.memberSince, now) ? null : d.memberSince,
    memberNo: accountType !== 'guest' && typeof d.memberNo === 'string' && MEMBER_NO.test(d.memberNo) ? d.memberNo : '',
  });
}

const nameOf = (key: string, options: readonly (readonly [string, string])[]) => options.find(([k]) => k === key)?.[1] ?? '';
// memberSince is shown as the member's Batch (owner rename 2026-12-03); the stored field keeps its name.
export function stageLabel(m: Membership): string {
  if (m.accountType === 'guest') return 'Guest';
  if (m.accountType !== 'member') return 'Not set';
  return nameOf(m.stage, STAGES) || 'Member';
}
export const batchLabel = (m: Membership) => (m.accountType === 'member' && m.memberSince ? String(m.memberSince) : '—');

// "Full-fledged member · Batch 2019 · No. 19-000301", "Guest", or "Not set".
export function membershipLabel(m: Membership): string {
  const member = m.accountType === 'member';
  return [stageLabel(m), member && m.memberSince ? `Batch ${m.memberSince}` : '', member && m.memberNo ? `No. ${m.memberNo}` : ''].filter(Boolean).join(' · ');
}
