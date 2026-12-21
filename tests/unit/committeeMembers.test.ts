import { addCandidates, committeesCsv } from '../../src/frontend/data/committeeMembers';
import type { UserRow } from '../../src/frontend/data/users';

const u = (uid: string, extra: Partial<UserRow> = {}): UserRow => ({ uid, email: `${uid}@x.com`, name: uid, role: 'member', createdAt: 0, addedBy: '', canEmailMembers: false, groups: [], ...extra });
const member = (memberSince: number) => ({ accountType: 'member' as const, stage: 'full' as const, memberSince, memberNo: '' });

describe('committee members', () => {
  const users = [
    u('ana', { membership: member(2019), nickname: 'Annie' }),
    u('ben'),
    u('cy', { email: 'no-email+25-000001@metropolitanms.invalid', membership: member(2020) }),
    u('di', { groups: ['tcom'], membership: member(2021) }),
  ];

  it('offers MMS members first, skips placeholder accounts and people already in', () => {
    const c = addCandidates(users, 'tcom', '');
    expect(c.members.map((x) => x.uid)).toEqual(['ana']);
    expect(c.others.map((x) => x.uid)).toEqual(['ben']);
    expect(addCandidates(users, 'tcom', 'annie').members.map((x) => x.uid)).toEqual(['ana']);
  });

  it('exports every committee with batch and membership', () => {
    const rows = committeesCsv([...users, u('ed', { groups: ['bot', 'tcom'] })]).replaceAll('"', '').split(/\r?\n/);
    expect(rows[0]).toBe('Committee,Name,Email,Batch,MMS member');
    expect(rows.slice(1).filter(Boolean)).toEqual(['BOT,ed,ed@x.com,—,no', 'TCom,di,di@x.com,2021,yes', 'TCom,ed,ed@x.com,—,no']);
  });
});
