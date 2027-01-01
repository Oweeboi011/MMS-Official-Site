// climbPrivate/{id} over the SDK (needs the signed-in user: rules let registrants and admins read).
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { toClimbPrivate, type ClimbPrivate } from '../data/climbPrivate';
import { payToOf, type PayTo } from '../data/payTo';
import { logAudit } from './auditLog';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

// null = not a registrant (permission denied) or nothing set yet.
export async function loadClimbPrivate(climbId: string): Promise<ClimbPrivate | null> {
  try {
    const snap = await getDoc(doc(firebase().db, 'climbPrivate', climbId));
    return snap.exists() ? toClimbPrivate(snap.data()) : null;
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied') return null;
    throw e;
  }
}

export async function loadClimbPrivateRaw(climbId: string): Promise<Record<string, unknown>> {
  const snap = await getDoc(doc(firebase().db, 'climbPrivate', climbId));
  return snap.exists() ? snap.data() : {};
}

const isOver = (c: Record<string, unknown>) => c.status === 'completed' || c.status === 'cancelled' || c.cancellationStatus === 'cancelled';

// A climb's own GCash: on its public record, or here once it is over. Throws when a finished climb's is refused,
// so nobody is sent to another account.
export async function loadClimbPayTo(climbId: string): Promise<PayTo | null> {
  const climb = (await getDoc(doc(firebase().db, 'climbs', climbId))).data() ?? {};
  const own = payToOf(climb);
  if (own) return own;
  try {
    const priv = await getDoc(doc(firebase().db, 'climbPrivate', climbId));
    return payToOf((priv.data()?.payTo ?? {}) as Record<string, unknown>);
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied' && !isOver(climb)) return null;
    throw e;
  }
}

// Balances of a finished climb go to the MMS QR from now on.
export async function clearClimbPayTo(climbId: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(doc(firebase().db, 'climbPrivate', climbId), { payTo: deleteField(), updatedAt: serverTimestamp() }, { merge: true });
  await logAudit({ action: 'climb GCash removed', targetType: 'climb', targetId: climbId });
}

// A new van gets an id, so riders stay with it when it is renamed.
export async function saveVans(climbId: string, rows: unknown): Promise<Record<string, unknown>[]> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const vans = (Array.isArray(rows) ? rows as Record<string, unknown>[] : []).map((v) => ({ ...v, id: v.id || crypto.randomUUID() }));
  await setDoc(doc(firebase().db, 'climbPrivate', climbId), { vans, updatedAt: serverTimestamp() }, { merge: true });
  await logAudit({ action: 'vans saved', targetType: 'climb', targetId: climbId, details: `${vans.length} van(s)` });
  return vans;
}

// Merge: the participants list (written by functions) is left alone.
export async function saveClimbPrivate(climbId: string, data: { preClimbMeetings: unknown; resources: unknown }): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(doc(firebase().db, 'climbPrivate', climbId), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  await logAudit({ action: 'meetings / resources saved', targetType: 'climb', targetId: climbId });
}
