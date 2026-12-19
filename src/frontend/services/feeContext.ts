import { collection, doc, getDoc, getDocs } from 'firebase/firestore/lite';
import { contextOf, type FeeContext } from '../data/feeEngine';
import { firebase } from './firebase';
import { withTrainingClimbFees } from './trainingClimbFees';

export async function feeContext(climbId: string): Promise<FeeContext> {
  const { db } = firebase();
  const [climb, priv] = await Promise.all([getDoc(doc(db, 'climbs', climbId)), getDoc(doc(db, 'climbPrivate', climbId)).catch(() => null)]);
  return contextOf(await withTrainingClimbFees(climbId, climb.data() ?? {}), priv?.data());
}

// Every climb's sharing groups in one read (admins only); empty when unreadable.
export async function allGroups(): Promise<Map<string, Record<string, unknown>>> {
  const snap = await getDocs(collection(firebase().db, 'climbPrivate')).catch(() => null);
  return new Map((snap?.docs ?? []).map((d) => [d.id, d.data()]));
}

// One lookup per climb for a list of registrations.
export async function feeContexts(climbIds: string[]): Promise<Map<string, FeeContext>> {
  const ids = [...new Set(climbIds.filter(Boolean))];
  return new Map(await Promise.all(ids.map(async (id) => [id, await feeContext(id)] as const)));
}
