import { describe, expect, it } from 'vitest';
import { mapClimb } from '../../src/frontend/data/climbs';
import { climbRsvpId, eventId, nextRsvp, rsvpDocId, tallyOf, type Rsvp } from '../../src/frontend/data/eventRsvp';

describe('event RSVPs', () => {
  it('builds the id shape the rules expect', () => {
    const id = eventId({ start: '2026-12-12', title: 'Nasugbu Trilogy: Day 1 & 2!' });
    expect(id).toBe('2026-12-12-nasugbu-trilogy-day-1-2');
    expect(id).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,80}$/);
    expect(eventId({ start: '2026-12-12', title: '¡¿' })).toBe('2026-12-12-event');
    expect(eventId({ start: '2026-12-12', title: 'x'.repeat(200) })).toHaveLength(91);
    expect(rsvpDocId(id, 'u1')).toBe(`${id}__u1`);
  });
  it('marks BMCM activities and training climbs members-only, and nothing else', () => {
    const bmcm = eventId({ start: '2026-12-12', title: 'Rope work', course: 'bmcm' });
    expect(bmcm).toBe('2026-12-12-m--rope-work');
    expect(eventId({ start: '2026-12-12', title: 'Pulag', kind: 'Training', climbId: 'c1' })).toBe('2026-12-12-m--pulag');
    expect(eventId({ start: '2026-12-12', title: 'M -- trail', course: 'amc' })).toBe('2026-12-12-m-trail');
    expect(eventId({ start: '2026-12-12', title: 'Pulag', kind: 'Open Climb', climbId: 'c1' })).toBe('2026-12-12-pulag');
  });
  it('keeps an existing roster ID when a training event is renamed or rescheduled', () => {
    expect(eventId({ start: '2027-01-03', title: 'New title', course: 'bmcm', rosterId: '2026-12-12-m--rope-work' }))
      .toBe('2026-12-12-m--rope-work');
  });
  it('keeps a climb roster ID when its title and date change', () => {
    const climb = mapClimb({
      id: 'c1', title: 'New title', type: 'training', status: 'open', startDate: '2027-01-03',
      rosterId: '2026-12-12-m--old-title',
    }, new Date('2026-01-01T00:00:00Z'));
    expect(climbRsvpId(climb)).toBe('2026-12-12-m--old-title');
  });
  it('counts going and interested, and knows my answer', () => {
    const rows: Rsvp[] = [
      { eventId: 'a', uid: 'u1', status: 'going' }, { eventId: 'a', uid: 'u2', status: 'going' },
      { eventId: 'a', uid: 'u3', status: 'interested' }, { eventId: 'b', uid: 'u1', status: 'interested' },
    ];
    expect(tallyOf(rows, 'a', 'u3')).toEqual({ going: 2, interested: 1, mine: 'interested' });
    expect(tallyOf(rows, 'c', 'u1')).toEqual({ going: 0, interested: 0, mine: null });
  });
  it('pressing the same answer again clears it', () => {
    expect(nextRsvp(null, 'going')).toBe('going');
    expect(nextRsvp('going', 'going')).toBeNull();
    expect(nextRsvp('going', 'interested')).toBe('interested');
  });
});
