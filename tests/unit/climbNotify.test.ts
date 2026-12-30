import { canAskToNotify, canRegister, climbRsvpId, eventId } from '../../src/frontend/data/eventRsvp';
import { climbEvents, type ScheduleClimb } from '../../src/frontend/data/climbs';

const climb = { id: 'c1', title: 'Nasugbu Trilogy', start: new Date('2026-12-12T00:00:00+08:00'), status: 'Open', type: 'Major', over: false } as unknown as ScheduleClimb;

describe('notify me (climb pages)', () => {
  it('uses the same id as the climb on the calendar', () => {
    expect(climbRsvpId(climb)).toBe(eventId(climbEvents([climb])[0]));
    expect(climbRsvpId({ ...climb, start: undefined })).toBeNull();
  });

  it('is offered only on open, upcoming, non-training climbs', () => {
    expect(canAskToNotify(climb)).toBe(true);
    expect(canAskToNotify({ ...climb, over: true })).toBe(false);
    expect(canAskToNotify({ ...climb, status: 'Closed' })).toBe(false);
    expect(canAskToNotify({ ...climb, type: 'Training' })).toBe(false);
    expect(canRegister({ ...climb, type: 'Training' })).toBe(true);
    expect(canAskToNotify({ ...climb, cancelled: true } as ScheduleClimb & { cancelled: boolean })).toBe(false);
  });
});
