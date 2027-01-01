// Where a climb's registrants pay. Once it is over its own GCash moves off the public climb to climbPrivate (daily job).
import { useEffect, useState } from 'react';
import type { ClimbDetail } from '../data/climbDetail';
import type { PayTo } from '../data/payTo';
import { loadClimbPayTo } from './climbPrivate';

// undefined = loading; 'failed' = unknown, so never fall back to another account; null = none of its own (MMS QR).
export type ClimbPayTo = PayTo | null | undefined | 'failed';

export function useClimbPayTo(climb: Pick<ClimbDetail, 'id' | 'payTo'> | null | undefined): ClimbPayTo {
  const id = climb && !climb.payTo ? climb.id : undefined;
  const [loaded, setLoaded] = useState<{ id: string; payTo: ClimbPayTo } | null>(null);
  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    const done = (payTo: ClimbPayTo) => { if (live) setLoaded({ id, payTo }); };
    loadClimbPayTo(id).then(done, () => done('failed'));
    return () => { live = false; };
  }, [id]);
  if (!climb || !id) return climb ? climb.payTo : climb; // null climb (a draft): the MMS QR
  return loaded?.id === id ? loaded.payTo : undefined;
}
