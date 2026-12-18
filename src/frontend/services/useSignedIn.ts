import { useEffect, useState, useSyncExternalStore } from 'react';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import { canManageClimb } from '../data/contentRights';
import type { Account } from './auth';
import { firebaseConfigured } from './firebaseEnv';

export type Who = { uid: string | null; admin: boolean; member: boolean; editor: boolean; trainingManager?: boolean };
const NOBODY: Who = { uid: null, admin: false, member: false, editor: false };
const whoOf = (a: Account): Who => ({
  uid: a.uid, admin: a.role === 'admin', member: a.membership?.accountType === 'member',
  editor: a.role === 'admin' || (a.groups ?? []).length > 0,
  trainingManager: canManageClimb({ role: a.role ?? '', groups: a.groups ?? [] }, true),
});

// Public pages: the Firebase SDK loads only for people the header already thinks are signed in.
export function useSignedIn(): Who {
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
