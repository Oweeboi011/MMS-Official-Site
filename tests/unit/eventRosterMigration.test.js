// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { planRosterOwners } from '../../tools/admin/eventRosterPlan.mjs';

const eventId = (e) => e.rosterId || `${e.start}-${e.course === 'bmcm' ? 'm--' : ''}${e.title.toLowerCase().replaceAll(' ', '-')}`;
const entry = (id, title, status = 'published') => ({ id, title, status, data: { date: '2026-01-01', course: 'bmcm' } });

describe('legacy event roster migration', () => {
  it('keeps existing IDs and reserves a planned event for its deterministic entry', () => {
    const plan = planRosterOwners([entry('first', 'Knots')], [], [{ start: '2026-01-02', title: 'Rope work', course: 'bmcm' }], eventId);
    expect(plan).toEqual([
      { rosterId: '2026-01-01-m--knots', entryId: 'first', updateEntry: true },
      { rosterId: '2026-01-02-m--rope-work', entryId: 'sample--2026-01-02-m--rope-work', updateEntry: false },
    ]);
  });

  it('stops rather than assigning a shared ID to separate existing entries', () => {
    expect(() => planRosterOwners([entry('first', 'Knots'), entry('second', 'Knots')], [], [], eventId))
      .toThrow('2026-01-01-m--knots');
  });

  it('keeps a published entry in place of its matching planned event', () => {
    const plan = planRosterOwners([entry('first', 'Knots')], [], [{ start: '2026-01-01', title: 'Knots', course: 'bmcm' }], eventId);
    expect(plan).toHaveLength(1);
    expect(plan[0].entryId).toBe('first');
  });

  it('stops when an unpublished entry shares a planned roster', () => {
    expect(() => planRosterOwners([entry('first', 'Knots', 'draft')], [], [{ start: '2026-01-01', title: 'Knots', course: 'bmcm' }], eventId))
      .toThrow('2026-01-01-m--knots');
  });

  it('reserves climb IDs without assigning them to a calendar entry', () => {
    const plan = planRosterOwners([], [{ start: '2026-01-01', title: 'Knots', course: 'bmcm', climbId: 'c1' }], [], eventId);
    expect(plan[0]).toEqual({ rosterId: '2026-01-01-m--knots', entryId: '', updateEntry: false, climbId: 'c1', updateClimb: true });
  });

  it('keeps a migrated climb roster after the title and date change', () => {
    const plan = planRosterOwners([], [{
      start: '2027-02-01', title: 'New name', course: 'bmcm', climbId: 'c1', rosterId: '2026-01-01-m--knots',
    }], [], eventId);
    expect(plan[0]).toEqual({ rosterId: '2026-01-01-m--knots', entryId: '', updateEntry: false, climbId: 'c1', updateClimb: false });
  });

  it('stops when a published climb shares a planned event roster', () => {
    const climb = { start: '2026-01-01', title: 'Knots', course: 'bmcm', climbId: 'c1', published: true };
    const sample = { start: '2026-01-01', title: 'Knots', course: 'bmcm' };
    expect(() => planRosterOwners([], [climb], [sample], eventId)).toThrow('2026-01-01-m--knots');
  });
});
