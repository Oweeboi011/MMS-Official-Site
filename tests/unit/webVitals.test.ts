import { p75, speedByRoute, vitalsRoute } from '../../src/frontend/data/webVitals';

describe('page speed', () => {
  it('groups detail pages and leaves signed-in pages out', () => {
    expect(vitalsRoute('/climbs/mt-apo/register')).toBe('/climbs/:id/register');
    expect(vitalsRoute('/about')).toBe('/about');
    expect(vitalsRoute('/admin/users')).toBe('');
    expect(vitalsRoute('/account')).toBe('');
  });
  it('takes the 75th percentile, skipping visits with no figure', () => {
    expect(p75([400, 100, null, 300, 200])).toBe(300);
    expect(p75([null])).toBeNull();
  });
  it('lists the most loaded pages first and marks slow ones', () => {
    const row = (path: string, lcp: number) => ({ at: 0, path, lcp, inp: null, cls: 0.01 });
    expect(speedByRoute([row('/a', 4000), row('/b', 900), row('/b', 1000)])).toMatchObject([{ path: '/b', loads: 2, lcp: 1000, slow: false, inp: null }, { path: '/a', slow: true }]);
  });
});
