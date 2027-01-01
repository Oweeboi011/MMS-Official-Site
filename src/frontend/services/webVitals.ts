// #439 how fast pages load for real visitors: one anonymous row per page load (no session or account), kept 90 days.
import { onCLS, onINP, onLCP } from 'web-vitals';
import { vitalsRoute } from '../data/webVitals';
import { analyticsOn, create, type Value } from './analytics';

export function watchVitals() {
  const path = vitalsRoute(location.pathname);
  if (!analyticsOn || !path) return;
  const start = location.pathname;
  const seen: Record<string, Value> = {};
  let left = false; // figures keep growing on later pages of the app: only the first page's count
  const keep = (name: string, places: number) => ({ value }: { value: number }) => {
    left ||= location.pathname !== start;
    if (!left) seen[name] = { doubleValue: Number(value.toFixed(places)) };
  };
  const live = { reportAllChanges: true };
  onLCP(keep('lcp', 0), live);
  onINP(keep('inp', 0), live);
  onCLS(keep('cls', 3), live);
  const send = () => {
    if (document.visibilityState !== 'hidden' || !seen.lcp) return;
    document.removeEventListener('visibilitychange', send);
    create('webVitals', { path: { stringValue: path }, ...seen }, 'timestamp');
  };
  document.addEventListener('visibilitychange', send);
}
