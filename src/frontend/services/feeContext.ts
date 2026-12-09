// Each climb's fee context for the fee engine: its current fees and start day (public climb doc) and its sharing
// groups (climbPrivate: admins and registrants only; unreadable → no groups).
import { doc, getDoc } from 'firebase/firestore/lite';
import { contextOf, type FeeContext } from '../data/feeEngine';
import { firebase } from './firebase';

export async function feeContext(climbId: string): Promise<FeeContext> {
  const { db } = firebase();
  const [climb, priv] = await Promise.all([getDoc(doc(db, 'climbs', climbId)), getDoc(doc(db, 'climbPrivate', climbId)).catch(() => null)]);
  return contextOf(climb.data() ?? {}, priv?.data());
}

// One lookup per climb for a list of registrations.
export async function feeContexts(climbIds: string[]): Promise<Map<string, FeeContext>> {
  const ids = [...new Set(climbIds.filter(Boolean))];
  const all = await Promise.all(ids.map((id) => feeContext(id).catch(() => null)));
  return new Map(ids.flatMap((id, i) => (all[i] ? [[id, all[i]] as const] : [])));
}
