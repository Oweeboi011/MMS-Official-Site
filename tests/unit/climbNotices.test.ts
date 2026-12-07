import { toClimbDetail } from '../../src/frontend/data/climbDetail';

describe('per-climb announcements', () => {
  it('shows pinned first, then newest, and drops empty ones', () => {
    const d = toClimbDetail({ title: 'T', announcements: [
      { message: 'Old', createdAt: 1 }, { message: 'Bring headlamps', pinned: true, createdAt: 0 }, { message: '' }, { message: 'New', createdAt: 5 },
    ] }, new Date())!;
    expect(d.notices.map((n) => n.message)).toEqual(['Bring headlamps', 'New', 'Old']);
    expect(d.notices[0].pinned).toBe(true);
  });
});

describe('route stats', () => {
  it('lists the route and each mountain first in At a glance', () => {
    const d = toClimbDetail({ title: 'Bakun Trilogy', status: 'open', peaksFormat: 'Trilogy', trailRoute: 'Traverse', mountains: [{ name: 'Mt. Tenglawan', elevation: '1,900' }, { name: 'Mt. Kabunian', elevation: '' }] }, new Date('2026-12-01'));
    expect(d?.stats.slice(0, 2)).toEqual([{ value: 'Trilogy · Traverse', label: 'Route' }, { value: 'Mt. Tenglawan, Mt. Kabunian', label: 'Mountains' }]);
    expect(d?.mountains[0]).toMatchObject({ name: 'Mt. Tenglawan', elevation: '1,900', difficulty: '' });
  });
});
