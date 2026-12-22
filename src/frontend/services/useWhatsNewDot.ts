import { useEffect, useState } from 'react';
import { lastSeen } from '../lib/releaseNoteSeen';

const KEY = 'mms:latestNoteAt';
const cached = () => { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return 0; } };

// True when a release note is newer than this browser last saw. One read per session; code loads on demand.
export function useWhatsNewDot(signedIn: boolean, pathname: string): boolean {
  const [latest, setLatest] = useState(cached);
  useEffect(() => {
    if (!signedIn || cached()) return;
    let live = true;
    void import('./releaseNotes').then((m) => m.publishedNotes(1)).then(([n]) => {
      const at = n?.publishedAt || -1; // -1: checked, nothing published
      try { sessionStorage.setItem(KEY, String(at)); } catch { /* private mode: check again next page */ }
      if (live) setLatest(at);
    }, () => undefined);
    return () => { live = false; };
  }, [signedIn]);
  return signedIn && latest > 0 && latest > lastSeen() && pathname !== '/account/whats-new';
}
