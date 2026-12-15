import { matchAccount, matchEntry, nameKey, parseSheet, planParticipants, sessionEventId } from '../../tools/admin/bmcmSeasonPlan.mjs';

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

  it('matches calendar entries by date: same title first, then shared words, never guesses between several', () => {
    const entries = [
      { id: '1', date: '2026-02-21', title: 'First Minor Training Hike' },
      { id: '2', date: '2026-02-21', title: 'Cookfest and Cook Fest briefing' },
      { id: '3', date: '2026-03-07', title: 'Night hike' },
      { id: '4', date: '2026-03-07', title: 'Second minor hike' },
    ];
    expect(matchEntry({ date: '2026-02-21', title: 'First Minor Training Hike' }, entries).entry?.id).toBe('1');
    expect(matchEntry({ date: '2026-02-21', title: 'Cook Fest' }, entries).entry?.id).toBe('2');
    expect(matchEntry({ date: '2026-03-07', title: 'Night Trek' }, entries).entry?.id).toBe('3');
    expect(matchEntry({ date: '2026-04-11', title: 'Rock Climb' }, entries)).toEqual({});
    expect(matchEntry({ date: '2026-03-07', title: 'Minor hike' }, entries).ambiguous).toHaveLength(2);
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
