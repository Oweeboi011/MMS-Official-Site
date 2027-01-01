import { describe, expect, it } from 'vitest';
import { batchRecords, filterTrainees, personKey, recordIds, sessionTotals, trackerCsvRows, trainees, unclearBalance, viewTrainees, withDues, yearSessions } from '../../src/frontend/data/traineeTracker';

const s = (title: string, start: string, extra = {}) => ({ title, start, kind: 'Training', course: 'bmcm', ...extra });
const sessions = yearSessions([s('Night trek', '2027-02-10'), s('Orientation', '2027-01-03', { required: true }), s('Wall', '2027-02-01', { required: true }),
  s('Old', '2026-03-01'), s('Other course', '2027-01-05', { course: 'amc' }), s('Gone', '2027-01-06', { removed: true }),
  s('Major hike', '2027-03-27', { course: undefined, climbId: 'c1' }), s('Open climb', '2027-03-28', { course: undefined, kind: 'Open Climb', climbId: 'c2' })], '2027');
const at = (id: string, eventId: string, uid: string, name: string, attended = false) => ({ id, eventId, uid, name, attended });

describe('trainee tracker', () => {
  it('keeps the year’s BMCM sessions and training climbs only', () => {
    expect(sessions.map((e) => e.title)).toEqual(['Orientation', 'Wall', 'Night trek', 'Major hike']);
  });

  it('groups by person, counts attendance, and is ready once every required session is attended', () => {
    const rows = trainees(sessions, [
      at('a1', '2027-01-03-m--orientation', 'u1', 'Ana', true), at('a2', '2027-02-01-m--wall', 'u1', 'Ana', true),
      at('b1', '2027-01-03-m--orientation', '', 'Ben Cruz', true), at('x', '2026-03-01-m--old', 'u9', 'Old timer', true),
    ], [{ key: 'n-ben-cruz', ready: true, oathEventId: '2027-06-05-oath', oathTaken: false }]);
    expect(rows.map((r) => [r.name, r.ready, r.missing.map((m) => m.title), r.overridden, r.oathEventId]))
      .toEqual([['Ana', true, [], false, ''], ['Ben Cruz', true, ['Wall'], true, '2027-06-05-oath']]);
    expect(rows[0].entries).toEqual({ '2027-01-03-m--orientation': 'a1', '2027-02-01-m--wall': 'a2' });
  });

  it('keys people by account, else by a document-safe name', () => {
    expect(personKey({ uid: 'u1', name: 'Ana' })).toBe('u1');
    expect(personKey({ uid: '', name: '  Ma. Ana  Dela Cruz ' })).toBe('n-ma-ana-dela-cruz');
    expect(personKey({ uid: '', name: 'José' })).toBe(personKey({ uid: '', name: 'jose' }));
    expect(personKey({ uid: '', name: '李明' })).not.toBe(personKey({ uid: '', name: '王芳' }));
  });

  it('lets TCom mark ready when no session is required yet, and keeps the mark once earned', () => {
    const none = yearSessions([s('Orientation', '2027-01-03')], '2027');
    const one = [at('a1', '2027-01-03-m--orientation', 'u1', 'Ana', true)];
    expect(trainees(none, one, [])[0]).toMatchObject({ ready: false, overridden: false, marked: false });
    expect(trainees(none, one, [{ key: 'u1', ready: true, oathEventId: '', oathTaken: false }])[0]).toMatchObject({ ready: true, overridden: true, marked: true });
    expect(trainees(sessions, [at('a1', '2027-01-03-m--orientation', 'u1', 'Ana', true), at('a2', '2027-02-01-m--wall', 'u1', 'Ana', true)],
      [{ key: 'u1', ready: true, oathEventId: '', oathTaken: false }])[0]).toMatchObject({ ready: true, overridden: false, marked: true });
  });

  it('flags required sessions already missed (behind), on track, graduated, oath taken only once graduated', () => {
    const regs = [at('a1', '2027-01-03-m--orientation', 'u1', 'Ana', true), at('b1', '2027-01-03-m--orientation', 'u2', 'Ben'),
      at('c1', '2027-01-03-m--orientation', 'u3', 'Cara', true), at('c2', '2027-02-01-m--wall', 'u3', 'Cara', true)];
    const recs = [{ key: 'u3', ready: false, oathEventId: '', oathTaken: true }, { key: 'u1', ready: false, oathEventId: '', oathTaken: true }];
    const rows = trainees(sessions, regs, recs, '2027-01-20');
    expect(rows.map((r) => [r.name, r.status, r.missed.map((m) => m.title), r.oathTaken]))
      .toEqual([['Ana', 'on-track', [], false], ['Ben', 'behind', ['Orientation'], false], ['Cara', 'complete', [], true]]);
    expect(filterTrainees(rows, 'behind').map((r) => r.name)).toEqual(['Ben']);
    expect(filterTrainees(rows, 'all')).toHaveLength(3);
  });
});

describe('trainee tracker views', () => {
  const regs = [at('a1', '2027-01-03-m--orientation', 'u1', 'Ána Cruz', true), at('a2', '2027-02-01-m--wall', 'u1', 'Ána Cruz', true),
    at('b1', '2027-01-03-m--orientation', 'u2', 'Ben'), at('b2', '2027-02-01-m--wall', 'u2', 'Ben'), at('c1', '2027-01-03-m--orientation', 'u3', 'Cara', true)];
  const rows = trainees(sessions, regs, [], '2027-02-05');

  it('searches names ignoring accents and sorts by attendance or status', () => {
    expect(viewTrainees(rows, 'ana', 'name').map((r) => r.name)).toEqual(['Ána Cruz']);
    expect(viewTrainees(rows, 'benj', 'name', { u2: 'Benjie' }).map((r) => r.name)).toEqual(['Ben']);
    expect(viewTrainees(rows, '', 'attended').map((r) => r.name)).toEqual(['Ána Cruz', 'Cara', 'Ben']);
    expect(viewTrainees(rows, '', 'status').map((r) => r.status)).toEqual(['behind', 'behind', 'complete']);
  });

  it('totals each session and flags held sessions with nobody ticked', () => {
    expect(sessionTotals(sessions, rows, '2027-02-05').slice(0, 2)).toEqual([
      { id: '2027-01-03-m--orientation', enrolled: 3, attended: 2, unrecorded: false },
      { id: '2027-02-01-m--wall', enrolled: 2, attended: 1, unrecorded: false },
    ]);
    const none = trainees(sessions, [at('b2', '2027-02-01-m--wall', 'u2', 'Ben')], [], '2027-02-05');
    expect(sessionTotals(sessions, none, '2027-02-05')[1]).toMatchObject({ unrecorded: true });
  });

  it('exports names and attendance only', () => {
    const csv = trackerCsvRows(sessions, viewTrainees(rows, '', 'name'));
    expect(csv[0].slice(0, 4)).toEqual(['Trainee', 'Status', 'Attended', '2027-01-03 Orientation (required)']);
    expect(csv[2]).toEqual(['Ben', 'Behind', '0/4', 'No', 'No', '', '', 'Orientation; Wall', '', '']);
  });

  it('adds what each account still owes on the batch’s Training records, and what is still required', () => {
    const linked = yearSessions([s('Orientation', '2027-01-03', { trainingRecordId: 'bmcm27' }), s('Wall', '2027-02-01', { trainingRecordId: 'bmcm27' }), s('Hike', '2027-03-27', { course: undefined, climbId: 'c1' })], '2027');
    expect(recordIds(linked)).toEqual(['bmcm27', 'c1']);
    const due = (uid: string, recordId: string, amount: number) => ({ uid, recordId, record: recordId, amount });
    const early = trainees(sessions, [...regs, at('d1', '2027-01-03-m--orientation', '', 'Dan')], [], '2027-01-20');
    const owed = withDues(early, [due('u2', 'bmcm27', 1500.5), due('u2', 'c1', 300.25), due('u3', 'bmcm27', 200), due('', 'bmcm27', 900)]);
    expect(owed.map((r) => [r.name, r.balance])).toEqual([['Ána Cruz', 0], ['Ben', 1800.75], ['Cara', 200], ['Dan', 0]]);
    expect(filterTrainees(owed, 'owing').map((r) => r.name)).toEqual(['Ben', 'Cara']);
    expect(viewTrainees(owed, '', 'balance').map((r) => r.name)).toEqual(['Ben', 'Cara', 'Ána Cruz', 'Dan']);
    const csv = trackerCsvRows(sessions, owed, 'Balance');
    expect(csv[0].slice(-3)).toEqual(['Required to go', 'Oath taken', 'Balance']);
    expect(csv[3].slice(-4)).toEqual(['', 'Wall', '', '200']);
  });

  it('never exports an unknown balance as 0', () => {
    const list = trainees(sessions, [at('a', 'x', 'u1', 'Paid'), at('b', 'x', 'u2', 'Unregistered'), at('c', 'x', '', 'Walk-in')].map((a) => ({ ...a, eventId: '2027-02-01-m--wall' })), [], '2027-01-01');
    const owed = withDues(list, [{ uid: 'u1', recordId: 'c1', record: 'Hike', amount: 0 }]);
    expect(owed.map(unclearBalance)).toEqual(['', 'Not registered for fees', 'Balance: no account']);
    expect(list.map(unclearBalance)).toEqual(['', '', '']); // not loaded: says nothing
    expect(unclearBalance(withDues(list, [{ uid: 'u1', recordId: 'c1', record: 'Hike', amount: 500, tba: true }])[0])).toBe('Some fees not set');
    expect(owed[0].dues).toEqual([]);
    expect(trackerCsvRows(sessions, owed, 'Balance').slice(1).map((r) => [r[0], r.at(-1)])).toEqual([['Paid', '0'], ['Unregistered', 'Not registered'], ['Walk-in', 'No account']]);
    const text = (dues: Parameters<typeof withDues>[1], incomplete = false) => withDues(list, dues, incomplete)[0].balanceText;
    const due = (extra = {}) => ({ uid: 'u1', recordId: 'c1', record: 'Hike', amount: 0, ...extra });
    expect([text([due({ tba: true })]), text([due({ tba: true, amount: 500 })]), text([due({ waitlisted: true })]), text([], true), text([due()], true), text([due({ amount: 500 })], true)]).toEqual(['TBA', '500 + TBA', 'Waitlisted', 'Unknown', 'Unknown', '500 + unknown']);
  });

  it('adds the year’s training climbs to the linked records and leaves cancelled ones out', () => {
    const rec = (id: string, day: string, extra = {}) => ({ id, title: id, day, listed: true, cancelled: false, ...extra });
    const records = [rec('bmcm', ''), rec('past-hike', '2026-05-01'), rec('next-year', '2027-05-01'), rec('draft', '2026-06-01', { listed: false }), rec('off', '2026-07-01', { listed: false, cancelled: true })];
    expect(batchRecords('2026', ['bmcm', 'off', 'gone'], records)).toEqual([{ id: 'bmcm', title: 'bmcm', deleted: false }, { id: 'gone', title: 'a deleted Training record', deleted: true }, { id: 'past-hike', title: 'past-hike', deleted: false }]);
  });
});
