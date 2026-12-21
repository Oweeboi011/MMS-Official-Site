import { existingMatch, searchUsers, usersCsv, type UserRow } from '../../src/frontend/data/users';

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
    expect(lines[0]).toBe('"Name","Nickname","Email","Role","Groups","Account type","Stage","Batch","Membership no.","Joined","Missing details"');
    expect(lines[1]).toContain('"15-000123"');
  });
});
