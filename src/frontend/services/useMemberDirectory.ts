import { useEffect, useMemo, useState } from 'react';
import { eventId } from '../data/eventRsvp';
import type { FullRow } from '../data/memberDirectory';
import { subpageContent } from '../data/subpages';
import { loadDirectory } from './memberDirectory';
import { useLiveBlocks } from './useSiteData';

const CALENDAR = '/activities/calendar';

// Every account with its counts (admins), once the calendar has loaded ([] while it loads). Keyed on the events'
// ids, speakers and teams: the calendar blocks are a new array each render. `fresh`: re-read accounts and records.
export function useMemberDirectory(fresh = false) {
  const blocks = useLiveBlocks(CALENDAR, subpageContent[CALENDAR]);
  const events = (blocks ?? []).flatMap((b) => (b.type === 'calendar' ? b.events : []));
  const key = blocks?.length ? events.map((e) => `${eventId(e)}${e.removed ? '!' : ''}${e.speakers ?? ''}${e.team ?? ''}`).join('|') : '';
  const stable = useMemo(() => events, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on content
  const [state, setState] = useState<{ rows: FullRow[]; capped: boolean } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    loadDirectory(stable, fresh).then((s) => { if (live) setState(s); }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [key, stable, fresh]);
  return { rows: state?.rows ?? null, capped: state?.capped ?? false, error };
}
