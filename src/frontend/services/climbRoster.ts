import { collection, doc, runTransaction, type DocumentReference, type Transaction } from 'firebase/firestore/lite';
import { firebase } from './firebase';

const memberRoster = (id: string) => /^\d{4}-\d{2}-\d{2}-m--/.test(id);

async function verifiedOwner(tx: Transaction, ref: DocumentReference) {
  const climb = await tx.get(ref);
  if (!climb.exists()) throw new Error('This climb no longer exists.');
  const rosterId = climb.data().rosterId;
  if (typeof rosterId !== 'string' || !rosterId) throw new Error('This legacy climb roster must be verified by an admin before editing.');
  const ownerRef = doc(firebase().db, 'eventRosterOwners', rosterId);
  const owner = await tx.get(ownerRef);
  if (!owner.exists() || owner.data().entryId !== '' || owner.data().climbId !== ref.id || owner.data().retired === true) {
    throw new Error('This climb roster ownership could not be verified. Ask an admin for help.');
  }
  return { rosterId, ownerRef };
}

export async function saveClimb(id: string | null, fields: Record<string, unknown>, start: string, type: string): Promise<string> {
  const db = firebase().db;
  const ref = id ? doc(db, 'climbs', id) : doc(collection(db, 'climbs'));
  await runTransaction(db, async (tx) => {
    if (id) {
      const { rosterId } = await verifiedOwner(tx, ref);
      if (memberRoster(rosterId) !== (type === 'training')) throw new Error('This climb cannot switch to or from training while keeping its roster.');
      tx.set(ref, fields, { merge: true });
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('A valid start date is needed to create this climb.');
      const rosterId = `${start}-${type === 'training' ? 'm--' : ''}climb--${ref.id.toLowerCase()}`;
      tx.set(ref, { ...fields, rosterId });
      tx.set(doc(db, 'eventRosterOwners', rosterId), { entryId: '', climbId: ref.id });
    }
  });
  return ref.id;
}

export async function deleteClimb(ref: DocumentReference): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const { ownerRef } = await verifiedOwner(tx, ref);
    tx.update(ownerRef, { retired: true });
    tx.delete(ref);
  });
}
