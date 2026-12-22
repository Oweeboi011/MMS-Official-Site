import { batchCounts, detailSteps, existingMatch, searchUsers, sortUsers, userFilter, usersCsv, type UserRow } from '../../src/frontend/data/users';

const u = (uid: string, email: string, name: string, extra: Partial<UserRow> = {}): UserRow => ({ uid, email, name, role: 'member', createdAt: 0, addedBy: '', canEmailMembers: false, groups: [], ...extra });
const rows = [
  u('a', 'juan.cruz@gmail.com', 'Juan Dela Cruz', { membership: { accountType: 'member', stage: 'full', memberSince: 2015, memberNo: '15-000123' } }),
  u('b', 'ana@x.com', 'Ana'),
];

describe('accounts page data', () => {
  it('searches email, name, membership number and batch', () => {
    expect(searchUsers(rows, '15-000123').map((r) => r.uid)).toEqual(['a']);
    expect(searchUsers(rows, 'batch 2015').map((r) => r.uid)).toEqual(['a']);
    expect(searchUsers(rows, 'ANA').map((r) => r.uid)).toEqual(['b']);
    expect(searchUsers(rows, ' ')).toHaveLength(2);
  });

  it('finds an existing account with the same email or full name before adding one', () => {
    expect(existingMatch(rows, 'juancruz+mms@gmail.com', 'Someone Else')?.uid).toBe('a');
    expect(existingMatch(rows, 'new@x.com', 'cruz, juan dela')?.uid).toBe('a');
    expect(existingMatch(rows, 'new@x.com', 'Ana')).toBeUndefined(); // one-word names are too common
  });

  it('exports accounts as CSV', () => {
    const lines = usersCsv(rows).split('\r\n');
    expect(lines[0]).toBe('"Name","Nickname","Email","Role","Groups","Account type","Stage","Batch","Membership no.","Joined","Missing details","Last sign-in","Sign-in method","Email verified","Sign-in disabled"');
    expect(lines[1]).toContain('"15-000123"');
    const uid = rows[0].uid;
    const withSignIn = usersCsv(rows, new Map([[uid, { uid, lastSignIn: 0, methods: ['Google'], verified: true, disabled: true }]])).split('\r\n')[1];
    expect(withSignIn).toMatch(/"never","Google","yes","yes"$/);
  });

  it('filters by sign-in state; accounts without sign-in details match none (Users #10)', () => {
    const [a, b] = rows;
    const signIns = new Map([[a.uid, { uid: a.uid, lastSignIn: 0, methods: [], verified: false, disabled: true }]]);
    for (const key of ['disabled', 'neversigned', 'unverified']) {
      expect(rows.filter(userFilter(key, new Map(), new Map(), signIns)).map((u) => u.uid)).toEqual([a.uid]);
    }
    expect(b).toBeDefined();
  });
});

describe('account detail steps', () => {
  it('counts missing details under Account and Membership', () => {
    const steps = detailSteps(u('x', 'x@mms.invalid', '', { membership: { accountType: 'member', stage: 'full', memberSince: 2015, memberNo: '' } as never }));
    expect(steps.account).toEqual({ filled: 0, total: 2, missing: ['name', 'email'] });
    expect(steps.membership).toEqual({ filled: 3, total: 4, missing: ['membership number'] });
    expect(detailSteps(u('y', 'y@x.com', 'Yna')).account).toEqual({ filled: 2, total: 2, missing: [] });
  });
});

describe('sorting accounts', () => {
  const list = [u('1', 'b@x.com', 'Ben', { createdAt: 2 }), u('2', 'a@x.com', 'Ana', { role: 'admin', createdAt: 0 }), u('3', 'c@x.com', 'Cara', { role: 'contributor', createdAt: 5 })];
  it('by name, newest, oldest (unknown last) and role', () => {
    expect(sortUsers(list, 'name').map((x) => x.name)).toEqual(['Ana', 'Ben', 'Cara']);
    expect(sortUsers(list, 'newest').map((x) => x.name)).toEqual(['Cara', 'Ben', 'Ana']);
    expect(sortUsers(list, 'oldest').map((x) => x.name)).toEqual(['Ben', 'Cara', 'Ana']);
    expect(sortUsers(list, 'role').map((x) => x.name)).toEqual(['Ana', 'Cara', 'Ben']);
  });
});

describe('batch counts', () => {
  const row = (uid: string, memberSince: number | null, memberNo = '', accountType: 'member' | 'guest' = 'member') =>
    ({ uid, email: '', name: uid, role: 'member', createdAt: 0, addedBy: '', canEmailMembers: false, groups: [], membership: { accountType, stage: 'full' as const, memberSince, memberNo } });
  const rows = [row('a', 2018, '18-000001'), row('b', 2018), row('c', null), row('d', null, '', 'guest'), row('e', 2026)];

  it('counts per batch, newest first, no batch last, guests left out', () => {
    expect(batchCounts(rows)).toEqual([
      { batch: '2026', accounts: 1, noNumber: 1 },
      { batch: '2018', accounts: 2, noNumber: 1 },
      { batch: '', accounts: 1, noNumber: 1 },
    ]);
  });

  it('filters by batch, no batch and no number', () => {
    const f = (k: string) => rows.filter(userFilter(k, new Map(), new Map())).map((u) => u.uid);
    expect(f('batch:2018')).toEqual(['a', 'b']);
    expect(f('nobatch')).toEqual(['c']);
    expect(f('nonumber')).toEqual(['b', 'c', 'e']);
  });
});
