import { describe, expect, it } from 'vitest';
import { personKey, trainees, yearSessions } from '../../src/frontend/data/traineeTracker';

const s = (title: string, start: string, extra = {}) => ({ title, start, kind: 'Training', course: 'bmcm', ...extra });
const sessions = yearSessions([s('Orientation', '2027-01-03', { required: true }), s('Wall', '2027-02-01', { required: true }), s('Night trek', '2027-02-10'),
  s('Old', '2026-03-01'), s('Other course', '2027-01-05', { course: 'amc' }), s('Gone', '2027-01-06', { removed: true })], '2027');
const at = (id: string, eventId: string, uid: string, name: string, attended = false) => ({ id, eventId, uid, name, attended });

describe('trainee tracker', () => {
  it('keeps the year’s BMCM sessions only', () => {
    expect(sessions.map((e) => e.title)).toEqual(['Orientation', 'Wall', 'Night trek']);
  });

  it('groups by person, counts attendance, and is ready once every required session is attended', () => {
    const rows = trainees(sessions, [
      at('a1', '2027-01-03-m--orientation', 'u1', 'Ana', true), at('a2', '2027-02-01-m--wall', 'u1', 'Ana', true),
      at('b1', '2027-01-03-m--orientation', '', 'Ben Cruz', true), at('x', '2026-03-01-m--old', 'u9', 'Old timer', true),
    ], [{ key: 'n-ben-cruz', ready: true, oathEventId: '2027-06-05-oath' }]);
    expect(rows.map((r) => [r.name, r.ready, r.missing.map((m) => m.title), r.overridden, r.oathEventId]))
      .toEqual([['Ana', true, [], false, ''], ['Ben Cruz', true, ['Wall'], true, '2027-06-05-oath']]);
    expect(rows[0].entries).toEqual({ '2027-01-03-m--orientation': 'a1', '2027-02-01-m--wall': 'a2' });
  });

  it('keys people by account, else by a document-safe name', () => {
    expect(personKey({ uid: 'u1', name: 'Ana' })).toBe('u1');
    expect(personKey({ uid: '', name: '  Ma. Ana  Dela Cruz ' })).toBe('n-ma-ana-dela-cruz');
  });
});
