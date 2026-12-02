import { buildDirectory, directoryCsv, filterDirectory } from '../../src/frontend/data/memberDirectory';
import { toMyClimb } from '../../src/frontend/data/myClimbs';
import type { UserRow } from '../../src/frontend/data/users';

const user = (uid: string, extra: Partial<UserRow> = {}): UserRow => ({ uid, email: `${uid}@x.com`, name: uid, role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [], ...extra });
const reg = (userId: string, climbId: string, status: string, noShow = false) => ({ userId, climb: toMyClimb(`${userId}-${climbId}`, { climbId, climbTitle: climbId, status, noShow }) });

describe('members directory', () => {
  const rows = buildDirectory(
    [user('ana', { groups: ['execom'], membership: { accountType: 'member', stage: 'full', memberSince: 2015 } }), user('ben')],
    [reg('ana', 'Pulag', 'confirmed'), reg('ana', 'Apo', 'confirmed', true), reg('ana', 'Tarak', 'pending'), reg('ben', 'Pulag', 'cancelled')],
    [{ id: 'c1', title: 'Pulag', date: 'Dec 5', officers: [{ uid: 'ana', role: 'Team Leader' }, { uid: '', role: 'Sweeper' }] }],
  );

  it('joins role, membership, confirmed climbs (no-shows out) and climbs led', () => {
    expect(rows[0]).toMatchObject({ name: 'ana', role: 'Standard · ExeCom', stage: 'Full-fledged member', batch: '2015', member: true, open: 1 });
    expect(rows[0].joined.map((c) => c.title)).toEqual(['Pulag']);
    expect(rows[0].officerOn).toEqual([{ climbId: 'c1', title: 'Pulag', date: 'Dec 5', role: 'Team Leader' }]);
    expect(rows[1]).toMatchObject({ name: 'ben', stage: 'Not set', batch: '—', joined: [], officerOn: [] });
  });

  it('filters members, officers and by name, and exports CSV', () => {
    expect(filterDirectory(rows, { text: '', view: 'members' }).map((r) => r.uid)).toEqual(['ana']);
    expect(filterDirectory(rows, { text: '', view: 'officers' }).map((r) => r.uid)).toEqual(['ana']);
    expect(filterDirectory(rows, { text: 'BEN@', view: 'all' }).map((r) => r.uid)).toEqual(['ben']);
    expect(directoryCsv(rows).split('\r\n')[1]).toBe('"ana","ana@x.com","Standard · ExeCom","Full-fledged member","2015","1","Pulag","1","Team Leader: Pulag"');
  });
});
