import { useEffect, useState } from 'react';
import type { FullRow } from '../data/memberDirectory';
import { subpageContent } from '../data/subpages';
import { loadDirectory } from './memberDirectory';
import { useLiveBlocks } from './useSiteData';

const CALENDAR = '/activities/calendar';

// Every account with its counts (admins). Recomputed when the live calendar lands; the reads are cached.
export function useMemberDirectory() {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  const [state, setState] = useState<{ rows: FullRow[]; capped: boolean } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!blocks) return undefined;
    let live = true;
    const events = blocks.flatMap((b) => (b.type === 'calendar' ? b.events : []));
    loadDirectory(events).then((s) => { if (live) setState(s); }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [blocks]);
  return { rows: state?.rows ?? null, capped: state?.capped ?? false, error };
}
