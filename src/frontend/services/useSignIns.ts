import { useEffect, useState } from 'react';
import type { SignInInfo } from '../data/users';
import { loadSignInInfo } from './users';

// Sign-in details by uid (admins). Reloads whenever `rows` changes (a new array after each action), so Disable shows at once.
export function useSignIns(rows: unknown[] | null): Map<string, SignInInfo> {
  const [map, setMap] = useState<Map<string, SignInInfo>>(new Map());
  useEffect(() => {
    if (!rows) return undefined;
    let live = true;
    loadSignInInfo().then((list) => { if (live) setMap(new Map(list.map((i) => [i.uid, i]))); }, () => undefined); // optional detail
    return () => { live = false; };
  }, [rows]);
  return map;
}
