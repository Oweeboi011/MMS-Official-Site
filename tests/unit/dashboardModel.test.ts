import { groupByStatus, pastNotCompleted, searchRows, waitlistedTotal, type DashboardRow } from '../../src/frontend/data/dashboardModel';

const row = (id: string, status: string) => ({ climb: { id } as DashboardRow['climb'], status, confirmed: 0, pending: 0, waitlisted: 0, unpaid: 0, toReview: 0, fee: 'TBA' });

describe('dashboard grouping', () => {
  it('lists non-empty groups in the old order, with unknown statuses last', () => {
    const groups = groupByStatus([row('a', 'completed'), row('b', 'open'), row('c', 'draft'), row('d', 'open'), row('e', 'weird')]);
    expect(groups.map((g) => [g.status, g.rows.length])).toEqual([['open', 2], ['draft', 1], ['completed', 1], ['weird', 1]]);
    expect(groups[1].label).toBe('Drafts');
    expect(groupByStatus([])).toEqual([]);
  });

  it('finds climbs by title, place or type and totals the waitlist', () => {
    const rows = [
      { ...row('a', 'open'), climb: { id: 'a', title: 'Mt. Pulag', location: 'Benguet', type: 'Major' } as DashboardRow['climb'], waitlisted: 2 },
      { ...row('b', 'open'), climb: { id: 'b', title: 'Mt. Batulao', location: 'Batangas', type: 'Minor' } as DashboardRow['climb'], waitlisted: 1 },
    ];
    expect(searchRows(rows, 'benguet').map((r) => r.climb.id)).toEqual(['a']);
    expect(searchRows(rows, ' minor ').map((r) => r.climb.id)).toEqual(['b']);
    expect(searchRows(rows, '')).toHaveLength(2);
    expect(waitlistedTotal(rows)).toBe(3);
  });

  it('flags climbs past their dates that nobody marked Completed or Cancelled', () => {
    const at = (id: string, status: string, over: boolean, postponed = false) => ({ ...row(id, status), climb: { id, over, postponed } as DashboardRow['climb'] });
    const rows = [at('a', 'open', true), at('b', 'completed', true), at('c', 'cancelled', true), at('d', 'open', false), at('e', 'closed', true), at('f', 'open', true, true)];
    expect(pastNotCompleted(rows).map((r) => r.climb.id)).toEqual(['a', 'e']);
  });
});
