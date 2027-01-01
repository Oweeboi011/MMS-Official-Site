import { buildDirectory, directoryChoices, directoryCsv, filterDirectory, lastClimb } from '../../src/frontend/data/memberDirectory';
import { toMyClimb } from '../../src/frontend/data/myClimbs';
import type { UserRow } from '../../src/frontend/data/users';

const user = (uid: string, extra: Partial<UserRow> = {}): UserRow => ({ uid, email: `${uid}@x.com`, name: uid, role: 'member', createdAt: 0, addedBy: 'self', canEmailMembers: false, groups: [], ...extra });
const reg = (userId: string, climbId: string, status: string, noShow = false) => ({ userId, climb: toMyClimb(`${userId}-${climbId}`, { climbId, climbTitle: climbId, status, noShow }) });

describe('members directory', () => {
  const rows = buildDirectory(
    [user('ana', { groups: ['execom'], membership: { accountType: 'member', stage: 'full', memberSince: 2015, memberNo: '' } }), user('ben')],
    [reg('ana', 'c1', 'confirmed'), reg('ana', 'Apo', 'confirmed', true), reg('ana', 'Tarak', 'pending'), reg('ana', 'Future', 'confirmed'), reg('ben', 'c1', 'cancelled')],
    [
      { id: 'c1', title: 'Pulag', dateLabel: '', start: new Date('2026-01-10T00:00:00+08:00'), end: new Date('2026-01-11T00:00:00+08:00'), kind: 'major', officers: [{ uid: 'ana', role: 'Team Leader' }, { uid: '', role: 'Sweeper' }] },
      { id: 'Future', title: 'Future', dateLabel: 'Next year', start: new Date('2027-05-01T00:00:00+08:00'), officers: [] },
    ],
    undefined,
    new Date('2026-12-03T00:00:00Z'),
  );

  it('joins role, membership, climbs joined (confirmed, over, no-shows out) and climbs led', () => {
    expect(rows[0]).toMatchObject({ name: 'ana', role: 'Standard', committee: 'ExeCom', stage: 'Full-fledged member', batch: '2015', member: true });
    expect(rows[0].joined.map((c) => [c.climbId, c.kind])).toEqual([['c1', 'Major']]); // not the no-show, the pending or the future climb
    expect(rows[0].officerOn).toEqual([{ climbId: 'c1', title: 'Pulag', date: expect.stringMatching(/^Jan 10\s–\s11, 2026$/), role: 'Team Leader', kind: 'Major', at: expect.any(Number) }]); // Intl puts thin spaces round the dash
    expect(rows[1]).toMatchObject({ name: 'ben', stage: 'Not set', batch: '—', joined: [], officerOn: [] });
  });

  it('filters members, officers and by name, and exports CSV', () => {
    expect(filterDirectory(rows, { text: '', view: 'members' }).map((r) => r.uid)).toEqual(['ana']);
    expect(filterDirectory(rows, { text: '', view: 'officers' }).map((r) => r.uid)).toEqual(['ana']);
    expect(filterDirectory(rows, { text: 'BEN@', view: 'all' }).map((r) => r.uid)).toEqual(['ben']);
    expect(filterDirectory(rows, { text: '2015', view: 'committee' }).map((r) => r.uid)).toEqual(['ana']);
    expect(directoryCsv(rows).split('\r\n')[1]).toBe('"ana","","ana@x.com","Standard","ExeCom","","Full-fledged member","2015","","—","1","c1","1","Team Leader: Pulag","","","","membership number","Yes"');
  });

  it('flags accounts with missing details, placeholder emails included', () => {
    const [ghost] = buildDirectory([user('ghost', { email: 'no-email+94-000001@metropolitanms.invalid' })], [], []);
    expect(ghost.missing).toEqual(['email', 'account type']);
    expect(filterDirectory(rows, { text: '', view: 'missing' }).map((r) => [r.uid, r.missing])).toEqual([['ana', ['membership number']], ['ben', ['account type']]]);
  });
});

describe('profile history order', () => {
  it('lists climbs led and joined newest first, undated last', () => {
    const climb = (id: string, start?: string) => ({ id, title: id, dateLabel: '', start: start ? new Date(start) : undefined, officers: [{ uid: 'ana', role: 'Sweeper' }] });
    const [ana] = buildDirectory(
      [user('ana')],
      [reg('ana', 'old', 'confirmed'), reg('ana', 'new', 'confirmed')],
      [climb('old', '2024-03-01'), climb('none'), climb('new', '2026-02-01')],
      undefined,
      new Date('2026-12-01'),
    );
    expect(ana.officerOn.map((c) => c.climbId)).toEqual(['new', 'old', 'none']);
    expect(ana.joined.map((c) => c.climbId)).toEqual(['new', 'old', 'none']); // led 'none' (undated, old data) counts once
  });
  it('counts climbs someone led as joined, once, but not future or cancelled ones', () => {
    const climb = (id: string, start: string, cancelled = false) => ({ id, title: id, dateLabel: '', start: new Date(start), officers: [{ uid: 'mj', role: 'Team Leader' }], cancelled });
    const [mj] = buildDirectory([user('mj')], [reg('mj', 'irid', 'confirmed')],
      [climb('irid', '2026-03-01'), climb('kap', '2026-05-01'), climb('off', '2026-06-01', true), climb('later', '2027-01-01')], undefined, new Date('2026-12-01'));
    expect(mj.joined.map((c) => c.climbId)).toEqual(['kap', 'irid']);
    expect(mj.officerOn).toHaveLength(4);
  });
});

describe('directory views and filters', () => {
  it('finds imported never-signed-in accounts, possible duplicates, batch and stage, and the last climb', () => {
    const rows = buildDirectory([
      user('ghost', { email: 'no-email+94-000001@metropolitanms.invalid', name: 'Juan Dela Cruz' }),
      user('juan', { name: 'Dela Cruz, Juan', membership: { accountType: 'member', stage: 'full', memberSince: 2015, memberNo: '' } }),
    ], [], []);
    expect(filterDirectory(rows, { text: '', view: 'placeholder' }).map((r) => r.uid)).toEqual(['ghost']);
    expect(filterDirectory(rows, { text: '', view: 'dupes' })).toHaveLength(2);
    expect(directoryChoices(rows)).toEqual({ batches: ['2015'], stages: ['Full-fledged member'] });
    expect(filterDirectory(rows, { text: '', view: 'all', batch: '2015', stage: 'Full-fledged member' }).map((r) => r.uid)).toEqual(['juan']);
    expect(lastClimb({ joined: [] })).toBe('');
  });
});

describe('active members', () => {
  it('counts a climb or activity in the last 12 months (owner 2026-12-21)', () => {
    const now = new Date('2026-12-21T12:00:00+08:00');
    const climbs = [
      { id: 'recent', title: 'Recent', dateLabel: '', start: new Date('2026-06-01'), officers: [] },
      { id: 'old', title: 'Old', dateLabel: '', start: new Date('2025-06-01'), officers: [] },
    ];
    const talk = (start: string) => ({ posts: [], roles: [], experience: '—', trained: [], outreach: [], speaker: [{ id: 'e', title: 'Talk', date: '', to: '', start }], served: [], remaining: [] });
    const rows = buildDirectory(
      [user('ana'), user('ben'), user('cara'), user('dan')],
      [reg('ana', 'recent', 'confirmed'), reg('ben', 'old', 'confirmed')],
      climbs, new Map([['cara', talk('2026-03-01')], ['dan', talk('2025-03-01')]]), now,
    );
    expect(filterDirectory(rows, { text: '', view: 'active' }).map((r) => r.uid)).toEqual(['ana', 'cara']);
  });
});

describe('nicknames', () => {
  it('shows and searches the nickname', () => {
    const rows = buildDirectory([user('ana', { name: 'Ana Reyes', nickname: 'Bebs' })], [], []);
    expect(rows[0].nickname).toBe('Bebs');
    expect(filterDirectory(rows, { text: 'bebs', view: 'all' })).toHaveLength(1);
    expect(directoryCsv(rows).split('\r\n')[0]).toContain('"Nickname"');
  });
});
