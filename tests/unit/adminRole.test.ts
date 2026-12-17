import { adminTransition, claimsFor, roleForGroups } from '../../src/backend/functions/src/shared/adminRole.js';

describe('roleForGroups', () => {
  it('makes committee members admins and ends admin when they leave every committee', () => {
    expect(roleForGroups({ role: 'member' }, { role: 'member', groups: ['tcom'] })).toBe('admin');
    expect(roleForGroups({ role: 'contributor' }, { role: 'contributor', groups: ['bot'] })).toBe('admin');
    expect(roleForGroups({ role: 'admin', groups: ['tcom'] }, { role: 'admin', groups: ['tcom', 'bot'] })).toBeNull();
    expect(roleForGroups({ role: 'admin', groups: ['tcom'] }, { role: 'admin', groups: [] })).toBe('member');
    // An admin who was never on a committee changes only by the one-time script, not on any write.
    expect(roleForGroups({ role: 'admin' }, { role: 'admin', name: 'x' })).toBeNull();
    expect(roleForGroups({ role: 'admin' }, null)).toBeNull();
  });
});

describe('adminTransition', () => {
  it('flags a change between admin, contributor and none', () => {
    expect(adminTransition({ role: 'member' }, { role: 'admin' })).toMatchObject({ changed: true, role: 'admin', lostAccess: false });
    expect(adminTransition({ role: 'member' }, { role: 'contributor' })).toMatchObject({ changed: true, role: 'contributor' });
    expect(adminTransition({ role: 'admin' }, { role: 'contributor' })).toMatchObject({ changed: true, role: 'contributor', lostAccess: true });
    expect(adminTransition({ role: 'contributor' }, { role: 'admin' })).toMatchObject({ changed: true, lostAccess: false });
    expect(adminTransition({ role: 'admin' }, null)).toMatchObject({ changed: true, role: '', lostAccess: true });
    expect(adminTransition({ role: 'admin' }, { role: 'admin' }).changed).toBe(false);
    expect(adminTransition(null, { role: 'member' }).changed).toBe(false);
  });

  it('clears the email grant whenever the account is not an admin', () => {
    expect(adminTransition({ role: 'admin' }, { role: 'contributor', canEmailMembers: true }).clearEmailGrant).toBe(true);
    expect(adminTransition({ role: 'admin' }, { role: 'member' }).clearEmailGrant).toBe(false);
    expect(adminTransition({ role: 'member' }, { role: 'admin', canEmailMembers: true }).clearEmailGrant).toBe(false);
  });
});

describe('claimsFor', () => {
  it('sets one role claim and keeps other claims', () => {
    expect(claimsFor({ x: 1 }, 'admin')).toEqual({ x: 1, admin: true });
    expect(claimsFor({ x: 1, admin: true }, 'contributor')).toEqual({ x: 1, contributor: true });
    expect(claimsFor({ x: 1, admin: true }, '')).toEqual({ x: 1 });
    expect(claimsFor(undefined, 'admin')).toEqual({ admin: true });
  });
});
