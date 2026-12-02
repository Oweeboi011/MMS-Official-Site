import { useSyncExternalStore } from 'react';
import { readFailures, retryReads, subscribeReads } from '../services/readStatus';

// Shown only while a public read has failed with nothing to fall back on (#456).
export default function ReadRetry() {
  const failed = useSyncExternalStore(subscribeReads, readFailures, () => 0) > 0;
  if (!failed) return null;
  return (
    <div className="read-retry" role="alert">
      <p>Some content couldn’t load. Check your connection.</p>
      <button type="button" className="btn btn-dark" onClick={retryReads}>Try again</button>
    </div>
  );
}
