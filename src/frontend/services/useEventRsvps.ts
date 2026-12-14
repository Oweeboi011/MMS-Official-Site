import { useCallback, useEffect, useState } from 'react';
import { nextRsvp, tallyOf, type Rsvp, type RsvpStatus, type RsvpTally } from '../data/eventRsvp';
import { useSignedIn } from './useSignedIn';

export interface EventRsvps {
  signedIn: boolean;
  error: string;
  tally: (eventId: string) => RsvpTally;
  press: (eventId: string, status: RsvpStatus) => void;
}

// Own answers for Notify me; the rules need an account, so signed out it loads nothing.
export function useEventRsvps(eventIds: readonly string[]): EventRsvps {
  const { uid } = useSignedIn();
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [error, setError] = useState('');
  const key = eventIds.join('|');

  useEffect(() => {
    if (!uid || !key) return undefined;
    let live = true;
    import('./eventRsvps').then((m) => m.loadRsvps(key.split('|')))
      .then((r) => { if (live) setRsvps(r); }, () => { if (live) setError('Could not load your answer.'); });
    return () => { live = false; };
  }, [uid, key]);

  const tally = useCallback((id: string) => tallyOf(rsvps, id, uid), [rsvps, uid]);
  const press = useCallback((id: string, status: RsvpStatus) => {
    if (!uid) return;
    const was = rsvps.find((r) => r.eventId === id && r.uid === uid);
    const next = nextRsvp(was?.status ?? null, status);
    const put = (row: Rsvp | undefined) => setRsvps((list) => [...list.filter((r) => !(r.eventId === id && r.uid === uid)), ...(row ? [row] : [])]);
    put(next ? { eventId: id, uid, status: next } : undefined); // show it at once; undo just this answer if the save fails
    setError('');
    import('./eventRsvps').then((m) => m.saveRsvp(uid, id, next)).catch(() => { put(was); setError('Could not save. Try again.'); });
  }, [rsvps, uid]);

  return { signedIn: Boolean(uid), error, tally, press };
}
