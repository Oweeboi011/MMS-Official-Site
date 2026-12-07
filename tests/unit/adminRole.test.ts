import { adminTransition, claimsFor } from '../../src/backend/functions/src/shared/adminRole.js';

describe('adminTransition', () => {
  it('flags only a change in admin status', () => {
    expect(adminTransition({ role: 'member' }, { role: 'admin' }).changed).toBe(true);
    expect(adminTransition(null, { role: 'admin' })).toMatchObject({ changed: true, isAdmin: true });
    expect(adminTransition({ role: 'admin' }, null)).toMatchObject({ changed: true, isAdmin: false });
    expect(adminTransition({ role: 'admin' }, { role: 'admin' }).changed).toBe(false);
    expect(adminTransition(null, { role: 'member' }).changed).toBe(false);
  });

  it('clears the email grant only when an admin loses the role', () => {
    expect(adminTransition({ role: 'admin' }, { role: 'member', canEmailMembers: true }).clearEmailGrant).toBe(true);
    expect(adminTransition({ role: 'admin' }, { role: 'member' }).clearEmailGrant).toBe(false);
    expect(adminTransition({ role: 'member' }, { role: 'admin', canEmailMembers: true }).clearEmailGrant).toBe(false);
  });
});

describe('officer transitions', () => {
  it('flags gaining or losing every group, and only losing admin revokes', () => {
    expect(adminTransition({ role: 'member' }, { role: 'member', groups: ['tcom'] })).toMatchObject({ changed: true, isOfficer: true, lostAdmin: false });
    expect(adminTransition({ role: 'member', groups: ['tcom'] }, { role: 'member', groups: [] })).toMatchObject({ changed: true, isOfficer: false });
    expect(adminTransition({ role: 'member', groups: ['tcom'] }, { role: 'member', groups: ['execom'] }).changed).toBe(false);
    expect(adminTransition({ role: 'admin' }, { role: 'member' }).lostAdmin).toBe(true);
  });

  it('adds or removes the officer claim', () => {
    expect(claimsFor({ admin: true }, true, true)).toEqual({ admin: true, officer: true });
    expect(claimsFor({ officer: true, x: 1 }, false, false)).toEqual({ x: 1 });
  });
});

describe('claimsFor', () => {
  it('adds or removes admin and keeps other claims', () => {
    expect(claimsFor({ x: 1 }, true)).toEqual({ x: 1, admin: true });
    expect(claimsFor({ x: 1, admin: true }, false)).toEqual({ x: 1 });
    expect(claimsFor(undefined, true)).toEqual({ admin: true });
  });
});
