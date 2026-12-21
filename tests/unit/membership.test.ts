import { describe, expect, it } from 'vitest';
import { isPlaceholderEmail, membershipLabel, missingAccountDetails, NO_MEMBERSHIP, toMembership } from '../../src/frontend/data/membership';

const now = new Date('2026-12-02T00:00:00+08:00');
const m = (extra: object) => ({ ...NO_MEMBERSHIP, ...extra });

describe('membership', () => {
  it('reads what admins set, dropping unknown values and impossible years', () => {
    expect(toMembership({ accountType: 'member', membershipStage: 'full', memberSince: 2019, memberNo: '19-000301' }, now)).toEqual({ accountType: 'member', stage: 'full', memberSince: 2019, memberNo: '19-000301' });
    expect(toMembership({ accountType: 'vip', membershipStage: 'honorary', memberSince: 1980, memberNo: '123' }, now)).toEqual(NO_MEMBERSHIP);
    expect(toMembership({ accountType: 'member', memberSince: 2030 }, now).memberSince).toBeNull();
  });

  it('gives guests no stage, year or number', () => {
    expect(toMembership({ accountType: 'guest', membershipStage: 'full', memberSince: 2019, memberNo: '19-000301' }, now)).toEqual(m({ accountType: 'guest' }));
  });

  it('labels it in plain words', () => {
    expect(membershipLabel(m({ accountType: 'member', stage: 'full', memberSince: 2019, memberNo: '19-000301' }))).toBe('Full-fledged member · Batch 2019 · No. 19-000301');
    expect(membershipLabel(m({ accountType: 'member' }))).toBe('Member');
    expect(membershipLabel(m({ accountType: 'guest' }))).toBe('Guest');
    expect(membershipLabel(NO_MEMBERSHIP)).toBe('Not set');
  });

  it('treats a reserved .invalid email as missing', () => {
    expect(isPlaceholderEmail('no-email+94-000001@metropolitanms.invalid')).toBe(true);
    expect(isPlaceholderEmail('ana@gmail.com')).toBe(false);
    const full = m({ accountType: 'member', stage: 'full', memberSince: 1994, memberNo: '94-000001' });
    expect(missingAccountDetails('Ana', 'no-email+94-000001@metropolitanms.invalid', full)).toEqual(['email']);
    expect(missingAccountDetails('Ana', 'ana@gmail.com', full)).toEqual([]);
  });
});

describe('a membership number means full-fledged (owner 2026-12-21)', () => {
  const now = new Date('2026-12-21T12:00:00+08:00');
  it('reads a numbered account as a full-fledged member, whatever stage was saved', () => {
    expect(toMembership({ accountType: 'member', membershipStage: '', memberSince: 2019, memberNo: '19-000301' }, now)).toMatchObject({ accountType: 'member', stage: 'full' });
    expect(toMembership({ accountType: '', membershipStage: 'trainee', memberNo: '24-000370' }, now)).toMatchObject({ accountType: 'member', stage: 'full' });
    expect(toMembership({ accountType: 'member', membershipStage: 'trainee', memberNo: '' }, now).stage).toBe('trainee');
    expect(toMembership({ accountType: 'guest', memberNo: '24-000370' }, now)).toMatchObject({ accountType: 'guest', stage: '', memberNo: '' });
  });
});
