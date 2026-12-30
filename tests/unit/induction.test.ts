import { inductionList, newInduction, oathEvents, stepCounts, stepOf, withGraduates } from '../../src/frontend/data/induction';
import type { TraineeRow } from '../../src/frontend/data/traineeTracker';
import type { CalendarEvent } from '../../src/frontend/lib/monthGrid';

describe('induction list', () => {
  const ready = newInduction('Kat Godoya', '2024');
  const inducted = { ...newInduction('Mc Alter Lanzon', '2022'), inducted: true, inductedAt: 'Mt. G2, 2–4 May 2026' };
  const done = { ...newInduction('Old One', '2011'), inducted: true, oathTaken: true };

  it('keys people without an account by name and walks the steps', () => {
    expect(ready.key).toBe('n-kat-godoya');
    expect([stepOf(ready), stepOf(inducted), stepOf(done)]).toEqual(['induction', 'oath', 'done']);
  });

  it('lists open steps by batch, finished last, and counts each step', () => {
    const rows = inductionList([done, ready, inducted, { ...ready, key: 'x', ready: false }]);
    expect(rows.map((r) => r.name)).toEqual(['Mc Alter Lanzon', 'Kat Godoya', 'Old One']);
    expect(stepCounts(rows)).toEqual({ induction: 1, oath: 1 });
  });

  it('adds people who graduated by attendance, once, by their account', () => {
    const row = (key: string, isReady: boolean) => ({ key, name: key, ready: isReady, inducted: false, inductedAt: '', oathEventId: '', oathTaken: false }) as TraineeRow;
    const rows = withGraduates([{ ...ready, key: 'u1', year: '2027' }], [row('u1', true), row('u2', true), row('u3', false)], '2027');
    expect(rows.map((r) => [r.year, r.key, r.ready])).toEqual([['2027', 'u1', true], ['2027', 'u2', true]]);
  });

  it('offers coming oath, induction and anniversary events', () => {
    const ev = (start: string, title: string): CalendarEvent => ({ start, title, kind: 'Organization' });
    const out = oathEvents([ev('2027-03-13', 'MMS 33rd Foundation Anniversary'), ev('2027-12-04', 'Oath Taking (MMS Christmas Party)'), ev('2027-04-10', 'Rock Climb'), ev('2026-01-01', 'Old oath')], '2026-12-22');
    expect(out.map((e) => e.title)).toEqual(['MMS 33rd Foundation Anniversary', 'Oath Taking (MMS Christmas Party)']);
  });
});
