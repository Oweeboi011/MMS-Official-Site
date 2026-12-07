import { describe, expect, it } from 'vitest';
import { eventId, isMembersOnlyId, nextRsvp, rsvpDocId, tallyOf, type Rsvp } from '../../src/frontend/data/eventRsvp';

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
    expect(isMembersOnlyId(bmcm)).toBe(true);
    expect(isMembersOnlyId(eventId({ start: '2026-12-12', title: 'Pulag', kind: 'Training', climbId: 'c1' }))).toBe(true);
    expect(isMembersOnlyId(eventId({ start: '2026-12-12', title: 'M -- trail', course: 'amc' }))).toBe(false);
    expect(isMembersOnlyId(eventId({ start: '2026-12-12', title: 'Pulag', kind: 'Open Climb', climbId: 'c1' }))).toBe(false);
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
