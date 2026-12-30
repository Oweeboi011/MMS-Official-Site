import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { logPageView } from '../services/analytics';

const SETTLE_MS = 1000; // a link by id moves to the climb's or event's readable address: count that one only

// #156: one anonymous page view per route change (production only; see services/analytics).
export default function PageViews() {
  const { pathname } = useLocation();
  useEffect(() => {
    const timer = setTimeout(() => logPageView(pathname), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [pathname]);
  return null;
}
