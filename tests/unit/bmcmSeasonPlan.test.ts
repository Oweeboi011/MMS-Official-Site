import { calendarEntryId, calendarRosterId, climbSession, matchAccount, matchEntry, nameKey, parseSheet, planParticipants, sessionEventId } from '../../tools/admin/bmcmSeasonPlan.mjs';

const sessions = [{ sheet: 'BMC' }, { sheet: 'Land Navigation, Orienteering' }];

describe('BMCM season import plan', () => {
  it('reads a sheet export: title-cased names, ticks, truncated headers', () => {
    const csv = 'LAST NAME,GIVEN NAME,BMC,"Land Navigation, Orien"\r\nBATIANCILA,MARK ANTHONY,TRUE,FALSE\nHALAY-AY,Lovelhitz,FALSE,TRUE\n,,,\n';
    expect(parseSheet(csv, sessions)).toEqual([
      { name: 'Mark Anthony Batiancila', ticks: [true, false] },
      { name: 'Lovelhitz Halay-Ay', ticks: [false, true] },
    ]);
  });

  it('refuses a sheet missing a session column', () => {
    expect(() => parseSheet('LAST NAME,GIVEN NAME,BMC\nA,B,TRUE', [...sessions])).toThrow(/Land Navigation/);
  });

  it('matches exact titles and requires explicit confirmation for similar titles', () => {
    const entries = [
      { id: '1', date: '2026-02-21', title: 'First Minor Training Hike' },
      { id: '2', date: '2026-02-21', title: 'Cookfest and Cook Fest briefing' },
      { id: '3', date: '2026-03-07', title: 'Night hike' },
      { id: '4', date: '2026-03-07', title: 'Second minor hike' },
    ];
    expect(matchEntry({ date: '2026-02-21', title: 'First Minor Training Hike' }, entries).entry?.id).toBe('1');
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest' }, entries).ambiguous).toEqual([entries[1]]);
    expect(matchEntry({ date: '2026-03-07', title: 'Night Trek' }, entries).ambiguous).toEqual([entries[2]]);
    expect(matchEntry({ date: '2026-04-11', title: 'Rock Climb' }, entries)).toEqual({});
    expect(matchEntry({ date: '2026-03-07', title: 'Minor hike' }, entries).ambiguous).toHaveLength(2);
  });

  it('refuses duplicate exact calendar matches rather than choosing an arbitrary event', () => {
    const entries = [
      { id: '1', date: '2026-02-21', title: 'Cook Fest' },
      { id: '2', date: '2026-02-21', title: 'Cook Fest' },
    ];
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest' }, entries).ambiguous).toHaveLength(2);
  });

  it('requires an explicit entry ID when a matching event moved to another date', () => {
    const entries = [{ id: 'moved', date: '2026-03-01', title: 'Cook Fest' }];
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest' }, entries).ambiguous).toEqual(entries);
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest', entryId: 'moved' }, entries).entry?.id).toBe('moved');
    expect(() => matchEntry({ date: '2026-02-21', title: 'Cook Fest', createNew: true }, entries)).toThrow(/entryId/);
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest', entryId: 'new-event', createNew: true }, entries)).toEqual({});
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest', entryId: 'moved', createNew: true }, entries).entry?.id).toBe('moved');
    expect(() => matchEntry({ date: '2026-02-21', title: 'Cook Fest', entryId: 'missing' }, entries)).toThrow(/missing/);
  });

  it('uses the existing stable roster or creates one from the new entry ID', () => {
    expect(calendarRosterId({ date: '2026-02-21', course: 'bmcm' }, { id: 'existing', rosterId: '2026-01-01-m--legacy' })).toBe('2026-01-01-m--legacy');
    expect(calendarRosterId({ date: '2026-02-21', course: 'bmcm' }, null, 'NewEvent')).toBe('2026-02-21-m--event--newevent');
    expect(() => calendarRosterId({ date: '2026-02-21', course: 'bmcm' }, { id: 'legacy' })).toThrow(/migration/i);
  });

  it('requires an explicit new event ID when no existing event can be identified', () => {
    expect(() => calendarEntryId({ title: 'Rescheduled training' }, undefined)).toThrow(/createNew/);
    expect(calendarEntryId({ title: 'New training', entryId: 'new-training', createNew: true }, undefined)).toBe('new-training');
    expect(calendarEntryId({ title: 'Renamed' }, { id: 'existing' })).toBe('existing');
  });

  it('links an account only on one exact name match', () => {
    const accounts = [{ uid: 'u1', name: 'José Rizal' }, { uid: 'u2', name: 'Ana Cruz' }, { uid: 'u3', name: 'ana cruz' }];
    expect(matchAccount('Jose Rizal', accounts)).toBe('u1');
    expect(matchAccount('Ana Cruz', accounts)).toBe('');
  });

  it('adds missing trainee entries and changes only differing ticks', () => {
    const id = sessionEventId('2026-01-17', 'Basic Mountaineering Course (BMC)');
    expect(id).toBe('2026-01-17-m--basic-mountaineering-course-bmc');
    const plan = planParticipants(
      [{ name: 'Ana Cruz', uid: '', ticks: [true, true] }, { name: 'Ben Reyes', uid: 'u9', ticks: [false, false] }],
      [{ eventId: id }, { eventId: '' }],
      [{ id: 'p1', eventId: id, uid: '', name: 'ana  cruz', attended: false }],
    );
    expect(plan.update).toEqual([{ id: 'p1', name: 'Ana Cruz', eventId: id, attended: true }]);
    expect(plan.create).toEqual([{ id: `${id}__u9`, eventId: id, uid: 'u9', name: 'Ben Reyes', attended: false }]);
    expect(nameKey('Ana Cruz')).toBe('n-ana-cruz');
  });
});

describe('BMCM season import: training climbs', () => {
  it('uses the climb’s Manila start day and title for the column id', () => {
    const s = climbSession({ sheet: 'First Major Hike', climb: 'c1' }, { type: 'training', title: 'Batch 2026: First Major', startDate: new Date('2026-03-27T16:00:00Z') });
    expect(s).toMatchObject({ date: '2026-03-28', eventId: '2026-03-28-m--batch-2026-first-major', climbOnly: true });
  });

  it('refuses a missing or open climb', () => {
    expect(() => climbSession({ sheet: 'X', climb: 'c2' }, { type: 'minor', title: 'Open', startDate: new Date() })).toThrow(/training/);
    expect(() => climbSession({ sheet: 'X', climb: 'c3' }, null)).toThrow(/missing/);
  });
});
