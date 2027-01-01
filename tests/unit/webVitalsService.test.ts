// @vitest-environment jsdom
import { create } from '../../src/frontend/services/analytics';
import { watchVitals } from '../../src/frontend/services/webVitals';

const report = vi.hoisted(() => ({}) as Record<string, (m: { value: number }) => void>);
vi.mock('web-vitals', () => ({ onLCP: (f: never) => { report.lcp = f; }, onINP: (f: never) => { report.inp = f; }, onCLS: (f: never) => { report.cls = f; } }));
vi.mock('../../src/frontend/services/analytics', () => ({ analyticsOn: true, create: vi.fn() }));

it('sends the first page’s figures once, without what happened on later pages', () => {
  history.replaceState(null, '', '/climbs/abc123');
  watchVitals();
  report.lcp({ value: 1234.6 });
  history.replaceState(null, '', '/climbs/mt-apo'); // the readable address
  report.cls({ value: 0.01234 });
  history.pushState(null, '', '/admin/members');
  report.inp({ value: 600 });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  document.dispatchEvent(new Event('visibilitychange'));
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith('webVitals', { path: { stringValue: '/climbs/:id' }, lcp: { doubleValue: 1235 }, cls: { doubleValue: 0.012 } }, 'timestamp');
});
