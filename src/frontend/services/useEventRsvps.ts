import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { nextRsvp, tallyOf, type Rsvp, type RsvpStatus, type RsvpTally } from '../data/eventRsvp';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import type { Account } from './auth';
import { firebaseConfigured } from './firebaseEnv';

export interface EventRsvps {
  signedIn: boolean;
  admin: boolean;
  member?: boolean; // account type Member: may answer members-only activities
  error: string;
  tally: (eventId: string) => RsvpTally;
  editor?: boolean; // admin, BOT, ExeCom or TCom: may edit calendar events (the editor checks again)
  press: (eventId: string, status: RsvpStatus, roster?: boolean) => void;
}

const NOBODY = { uid: null, admin: false, member: false, editor: false, name: '' };

// The calendar is a public page: the Firebase SDK loads only for people the header already thinks are signed in.
type Who = { uid: string | null; admin: boolean; member: boolean; editor: boolean; name: string };
const whoOf = (a: Account): Who => ({
  uid: a.uid, admin: a.role === 'admin', member: a.membership?.accountType === 'member',
  editor: a.role === 'admin' || (a.groups ?? []).length > 0, name: a.profileName || a.name || '',
});
function useSignedIn(): Who {
  const hinted = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [who, setWho] = useState<Who>(NOBODY);
  useEffect(() => {
    if (!hinted || !firebaseConfigured) return undefined;
    let live = true;
    let stop: (() => void) | undefined;
    void import('./auth').then(({ watchAccount }) => {
      if (live) stop = watchAccount((a) => setWho(a ? whoOf(a) : NOBODY), () => setWho(NOBODY));
    });
    return () => { live = false; stop?.(); };
  }, [hinted]);
  return hinted ? who : NOBODY;
}

// Signed-in members see counts and can answer; everyone else gets a sign-in prompt (the rules need an account).
export function useEventRsvps(eventIds: readonly string[]): EventRsvps {
  const { uid, admin, member, editor, name } = useSignedIn();
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [error, setError] = useState('');
  const key = eventIds.join('|');

  useEffect(() => {
    if (!uid || !key) return undefined;
    let live = true;
    import('./eventRsvps').then((m) => m.loadRsvps(key.split('|')))
      .then((r) => { if (live) setRsvps(r); }, () => { if (live) setError('Could not load who is going.'); });
    return () => { live = false; };
  }, [uid, key]);

  const tally = useCallback((id: string) => tallyOf(rsvps, id, uid), [rsvps, uid]);
  const press = useCallback((id: string, status: RsvpStatus, roster = false) => {
    if (!uid) return;
    const was = rsvps.find((r) => r.eventId === id && r.uid === uid);
    const next = nextRsvp(was?.status ?? null, status);
    const put = (row: Rsvp | undefined) => setRsvps((list) => [...list.filter((r) => !(r.eventId === id && r.uid === uid)), ...(row ? [row] : [])]);
    put(next ? { eventId: id, uid, status: next } : undefined); // show it at once; undo just this answer if the save fails
    setError('');
    import('./eventRsvps').then((m) => m.saveRsvp(uid, id, next, roster ? name : null)).catch(() => { put(was); setError('Could not save. Try again.'); });
  }, [rsvps, uid, name]);

  return { signedIn: Boolean(uid), admin: Boolean(uid) && admin, member: Boolean(uid) && member, editor: Boolean(uid) && editor, error, tally, press };
}
