import { describe, expect, it } from 'vitest';
import { membershipLabel, toMembership } from '../../src/frontend/data/membership';

const now = new Date('2026-12-02T00:00:00+08:00');

describe('membership', () => {
  it('reads what admins set, dropping unknown values and impossible years', () => {
    expect(toMembership({ accountType: 'member', membershipStage: 'full', memberSince: 2019 }, now)).toEqual({ accountType: 'member', stage: 'full', memberSince: 2019 });
    expect(toMembership({ accountType: 'vip', membershipStage: 'honorary', memberSince: 1980 }, now)).toEqual({ accountType: '', stage: '', memberSince: null });
    expect(toMembership({ accountType: 'member', memberSince: 2030 }, now).memberSince).toBeNull();
  });

  it('gives guests no stage or year', () => {
    expect(toMembership({ accountType: 'guest', membershipStage: 'full', memberSince: 2019 }, now)).toEqual({ accountType: 'guest', stage: '', memberSince: null });
  });

  it('labels it in plain words', () => {
    expect(membershipLabel({ accountType: 'member', stage: 'full', memberSince: 2019 })).toBe('Full-fledged member · since 2019');
    expect(membershipLabel({ accountType: 'member', stage: '', memberSince: null })).toBe('Member');
    expect(membershipLabel({ accountType: 'guest', stage: '', memberSince: null })).toBe('Guest');
    expect(membershipLabel({ accountType: '', stage: '', memberSince: null })).toBe('Not set');
  });
});
