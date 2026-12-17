import { describe, expect, it } from 'vitest';
import { membershipLabel, NO_MEMBERSHIP, toMembership } from '../../src/frontend/data/membership';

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
});
