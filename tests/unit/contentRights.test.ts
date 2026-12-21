import { canManageClimb, cleanGroups, groupLabel, rightsFor, rightsLabel, runsClimbs, seesWorkflow } from '../../src/frontend/data/contentRights';
import { accountLinks } from '../../src/frontend/data/accountLinks';

const person = (role: string, ...groups: string[]) => ({ role, groups });

describe('rightsFor', () => {
  it('lets BOT, ExeCom and admins submit and publish every page', () => {
    for (const p of [person('member', 'bot'), person('member', 'execom'), person('admin')]) {
      expect(rightsFor(p, 'membership')).toEqual({ submit: true, publish: true });
      expect(rightsFor(p, 'calendar').publish).toBe(true);
    }
  });

  it('limits TCom to calendar, media, trails and destinations', () => {
    const tcom = person('member', 'tcom');
    for (const page of ['calendar', 'media', 'trails', 'destinations'] as const) expect(rightsFor(tcom, page).submit).toBe(true);
    expect(rightsFor(tcom, 'membership')).toEqual({ submit: false, publish: false });
  });

  it('gives a plain member nothing', () => {
    expect(rightsFor(person('member'), 'calendar').submit).toBe(false);
  });
});

describe('rightsLabel', () => {
  it('summarises what a person can edit', () => {
    expect(rightsLabel(person('member'))).toBe('No content rights');
    expect(rightsLabel(person('admin'))).toBe('All pages');
    expect(rightsLabel(person('member', 'tcom'))).toBe('Calendar of Activities, Media, Trails, Destinations');
  });
});

describe('groups', () => {
  it('keeps only known groups in a fixed order', () => {
    expect(cleanGroups(['tcom', 'x', 'bot', 'bot'])).toEqual(['bot', 'tcom']);
    expect(cleanGroups(undefined)).toEqual([]);
    expect(groupLabel('execom')).toBe('ExeCom');
  });
});

describe('contributors (ADR 0021)', () => {
  it('run every climb but get no other rights', () => {
    expect([runsClimbs(person('contributor')), runsClimbs(person('admin')), runsClimbs(person('member', 'tcom'))]).toEqual([true, true, false]);
    expect([canManageClimb(person('contributor'), false), canManageClimb(person('member', 'tcom'), false), canManageClimb(person('member', 'tcom'), true)]).toEqual([true, false, true]);
    expect(rightsFor(person('contributor'), 'calendar')).toEqual({ submit: false, publish: false });
  });

  it('see Climbs admin in the account menu, admins see Admin', () => {
    const labels = (who: Parameters<typeof accountLinks>[0]) => accountLinks(who).map((l) => l.label);
    expect(labels({ admin: false, officer: false, climbs: true })).toContain('Climbs admin');
    expect(labels({ admin: true, officer: false, climbs: true })).not.toContain('Climbs admin');
    expect(labels({ admin: false, officer: true })).not.toContain('Open Climb closeouts');
    expect(labels({ admin: false, officer: true, execom: true })).toContain('Open Climb closeouts');
  });

  it('shows Site workflow to MMS members, officers and admins, never guests', () => {
    expect(seesWorkflow({ role: 'member', membership: { accountType: 'member' } })).toBe(true);
    expect(seesWorkflow({ role: 'member', groups: ['tcom'] })).toBe(true);
    expect(seesWorkflow({ role: 'admin' })).toBe(true);
    expect(seesWorkflow({ role: 'member', membership: { accountType: 'guest' } })).toBe(false);
    expect(accountLinks({ admin: false, officer: false, member: true }).map((l) => l.to)).toContain('/admin/workflow');
    expect(accountLinks({ admin: false, officer: false }).map((l) => l.to)).not.toContain('/admin/workflow');
  });
});
