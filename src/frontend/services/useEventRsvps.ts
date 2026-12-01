import { useCallback, useEffect, useState } from 'react';
import { nextRsvp, tallyOf, type Rsvp, type RsvpStatus, type RsvpTally } from '../data/eventRsvp';
import { loadRsvps, saveRsvp } from './eventRsvps';
import { useAccount } from './useAccount';

export interface EventRsvps {
  signedIn: boolean;
  error: string;
  tally: (eventId: string) => RsvpTally;
  press: (eventId: string, status: RsvpStatus) => void;
}

// Signed-in members see counts and can answer; everyone else gets a sign-in prompt (the rules need an account).
export function useEventRsvps(eventIds: readonly string[]): EventRsvps {
  const account = useAccount();
  const uid = account.status === 'signedIn' ? account.account.uid : null;
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [error, setError] = useState('');
  const key = eventIds.join('|');

  useEffect(() => {
    if (!uid || !key) return undefined;
    let live = true;
    loadRsvps(key.split('|')).then((r) => { if (live) setRsvps(r); }, () => { if (live) setError('Could not load who is going.'); });
    return () => { live = false; };
  }, [uid, key]);

  const tally = useCallback((id: string) => tallyOf(rsvps, id, uid), [rsvps, uid]);
  const press = useCallback((id: string, status: RsvpStatus) => {
    if (!uid) return;
    const before = rsvps;
    const next = nextRsvp(tallyOf(before, id, uid).mine, status);
    const others = before.filter((r) => !(r.eventId === id && r.uid === uid));
    setRsvps(next ? [...others, { eventId: id, uid, status: next }] : others); // show it at once; undo if the save fails
    setError('');
    saveRsvp(uid, id, next).catch(() => { setRsvps(before); setError('Could not save. Try again.'); });
  }, [rsvps, uid]);

  return { signedIn: Boolean(uid), error, tally, press };
}
