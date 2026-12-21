import { describe, expect, it } from 'vitest';
import { needsYou, type DashboardData, type DashboardRow } from '../../src/frontend/data/dashboardModel';

const totals = (over: Partial<DashboardData['totals']>): DashboardData['totals'] => ({ climbs: 3, registrations: 10, toReview: 0, unpaid: 4, pending: 0, ...over });
const row = (id: string) => ({ climb: { id } } as DashboardRow);

describe('dashboard Needs you', () => {
  it('lists only what needs action, most urgent first, each linked to its filtered list', () => {
    const items = needsYou(totals({ toReview: 2, pending: 1 }), [row('a')], 3);
    expect(items.map((i) => [i.count, i.label, i.to])).toEqual([
      [2, 'payment receipts to check', '/admin/registrations?payment=submitted'],
      [1, 'registrations to confirm', '/admin/registrations?status=pending'],
      [1, 'past climbs to mark Completed', '/admin/climbs/a'],
      [3, 'membership inquiries without a follow-up', '/admin/site-content?tab=inquiries'],
    ]);
  });
  it('points several past climbs at the list on the dashboard, and is empty when all clear', () => {
    expect(needsYou(totals({}), [row('a'), row('b')], null)[0].to).toBe('/admin#past-due');
    expect(needsYou(totals({}), [], null)).toEqual([]);
  });
});
