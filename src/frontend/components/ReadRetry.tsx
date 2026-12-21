import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { clearReadFailures, readFailures, retryReads, subscribeReads } from '../services/readStatus';

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

// Back online: reload whatever failed while the connection was down.
const retryOnReconnect = () => {
  window.addEventListener('online', retryReads);
  return () => window.removeEventListener('online', retryReads);
};

// Offline, or a public read on this page failed with nothing to fall back on (#456).
export default function ReadRetry() {
  const { pathname } = useLocation();
  useEffect(() => { clearReadFailures(); }, [pathname]);
  useEffect(retryOnReconnect, []);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const failed = useSyncExternalStore(subscribeReads, readFailures, () => 0) > 0;
  if (!online) {
    return (
      <div className="read-retry" role="status">
        <p>You’re offline. Pages already open still show; anything you save won’t go through until you reconnect.</p>
      </div>
    );
  }
  if (!failed) return null;
  return (
    <div className="read-retry" role="alert">
      <p>Some content couldn’t load. Check your connection.</p>
      <button type="button" className="btn btn-dark" onClick={retryReads}>Try again</button>
    </div>
  );
}
