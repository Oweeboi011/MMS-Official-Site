import { useEffect, useState } from 'react';
import type { SignInInfo } from '../data/users';
import { loadSignInInfo } from './users';

export type SignInState = 'loading' | 'ready' | 'failed';

// Sign-in details by uid (admins). Reloads whenever `rows` changes (a new array after each action), so Disable shows at once.
export function useSignIns(rows: unknown[] | null): { signIns: Map<string, SignInInfo>; state: SignInState } {
  const [signIns, setSignIns] = useState<Map<string, SignInInfo>>(new Map());
  const [state, setState] = useState<SignInState>('loading');
  useEffect(() => {
    if (!rows) return undefined;
    let live = true;
    loadSignInInfo().then((list) => {
      if (!live) return;
      setSignIns(new Map(list.map((i) => [i.uid, i])));
      setState('ready');
    }, () => { if (live) setState('failed'); });
    return () => { live = false; };
  }, [rows]);
  return { signIns, state };
}
