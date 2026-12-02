import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { clearReadFailures, readFailures, retryReads, subscribeReads } from '../services/readStatus';

// Shown only while a public read on this page has failed with nothing to fall back on (#456).
export default function ReadRetry() {
  const { pathname } = useLocation();
  useEffect(() => { clearReadFailures(); }, [pathname]);
  const failed = useSyncExternalStore(subscribeReads, readFailures, () => 0) > 0;
  if (!failed) return null;
  return (
    <div className="read-retry" role="alert">
      <p>Some content couldn’t load. Check your connection.</p>
      <button type="button" className="btn btn-dark" onClick={retryReads}>Try again</button>
    </div>
  );
}
