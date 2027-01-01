import { climbsSpec } from '../../src/frontend/data/climbSchema';
import { setupGaps } from '../../src/frontend/data/climbSetup';
import { toForm, validate } from '../../src/frontend/data/siteSchemas';
import { intakeOf, properSessions } from '../../src/frontend/data/trainingIntake';

const form = (trainingIntake?: unknown, type = 'training') =>
  toForm(climbsSpec, { title: 'BMCM 2027', location: 'Manila', type, status: 'open', startDate: '2027-01-16', trainingIntake });

describe('training intake', () => {
  it('round-trips both kinds of intake', () => {
    for (const intake of [{ course: 'bmcm' }, { course: 'later', bmcProperEntryId: 'e1' }]) {
      expect(validate(climbsSpec, form(intake))).toBeNull();
      expect(intakeOf(form(intake))).toEqual(intake);
    }
  });

  it('drops a leftover session on BMCM, and any intake on an open climb', () => {
    expect(intakeOf({ ...form({ course: 'later', bmcProperEntryId: 'e1' }), 'trainingIntake.course': 'bmcm' })).toEqual({ course: 'bmcm' });
    expect(intakeOf(form({ course: 'bmcm' }, 'major'))).toBeNull();
  });

  it('refuses a later course without its session', () => {
    expect(validate(climbsSpec, form({ course: 'later' }))).toMatch(/BMC Proper session/);
  });

  it('warns that a training without an intake takes nobody', () => {
    expect(setupGaps(form()).join()).toMatch(/who can register/);
    expect(setupGaps(form({ course: 'bmcm' })).join()).not.toMatch(/who can register/);
    expect(setupGaps(form(undefined, 'major')).join()).not.toMatch(/who can register/);
  });

  it('offers only sessions the rules would accept, newest first', () => {
    const data = { kind: 'training', course: 'bmcm', bmcProper: '1', rosterId: 'r', date: '2026-01-17' };
    const entry = (id: string, over: object = {}) => ({ id, title: 'BMC Proper', data: { ...data, ...over } });
    expect(properSessions([
      entry('old'), entry('new', { date: '2027-01-16', endDate: '2027-01-17' }), entry('unmarked', { bmcProper: undefined }),
      entry('removed', { removed: '1' }), entry('no-roster', { rosterId: '' }), entry('other', { course: 'first-aid' }),
    ])).toEqual([{ id: 'new', label: 'BMC Proper (Jan 16–17, 2027)' }, { id: 'old', label: 'BMC Proper (Jan 17, 2026)' }]);
  });
});
