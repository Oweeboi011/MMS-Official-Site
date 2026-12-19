import { collection, deleteField, doc, runTransaction, type DocumentReference, type Transaction } from 'firebase/firestore/lite';
import { firebase } from './firebase';
import { trainingClimbFeesRef } from './trainingClimbFees';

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
  return { rosterId, ownerRef, legacyFees: climb.data().fees };
}

// Fee row order matters; Firestore map key order does not.
function scheduleKey(fees: unknown[]) {
  return JSON.stringify(fees, (_, value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
  });
}

async function editTrainingFees(tx: Transaction, id: string, legacy: unknown, loaded: unknown[] | undefined, fees: unknown) {
  if (!loaded || !Array.isArray(fees)) throw new Error('Load the Training fee schedule before saving this record.');
  const changed = fees !== loaded && scheduleKey(fees) !== scheduleKey(loaded);
  if (!changed && legacy === undefined) return;
  const ref = trainingClimbFeesRef(id);
  const schedule = await tx.get(ref);
  const current = schedule.exists() ? schedule.data().fees : legacy;
  if (!Array.isArray(current)) throw new Error('This Training fee schedule is missing or invalid. Ask an admin to review it.');
  if (!changed) {
    if (!schedule.exists()) tx.set(ref, { fees: current });
    return;
  }
  if (scheduleKey(current) !== scheduleKey(loaded)) {
    throw new Error('Training fees changed since you opened this record. Reload and review the schedule before saving.');
  }
  tx.set(ref, { fees });
}

export async function saveClimb(id: string | null, fields: Record<string, unknown>, start: string, type: string, loadedFees?: unknown[]): Promise<string> {
  const db = firebase().db;
  const ref = id ? doc(db, 'climbs', id) : doc(collection(db, 'climbs'));
  const training = type === 'training';
  const { fees, ...withoutFees } = fields;
  const publicFields = training ? { ...withoutFees, ...(id ? { fees: deleteField() } : {}) } : fields;
  await runTransaction(db, async (tx) => {
    if (id) {
      const { rosterId, legacyFees } = await verifiedOwner(tx, ref);
      if (memberRoster(rosterId) !== training) throw new Error('This climb cannot switch to or from training while keeping its roster.');
      if (training) await editTrainingFees(tx, id, legacyFees, loadedFees, fees);
      tx.set(ref, publicFields, { merge: true });
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('A valid start date is needed to create this climb.');
      const rosterId = `${start}-${training ? 'm--' : ''}climb--${ref.id.toLowerCase()}`;
      tx.set(ref, { ...publicFields, rosterId });
      tx.set(doc(db, 'eventRosterOwners', rosterId), { entryId: '', climbId: ref.id });
      if (training) {
        if (!Array.isArray(fees)) throw new Error('Load the Training fee schedule before saving this record.');
        tx.set(trainingClimbFeesRef(ref.id), { fees });
      }
    }
  });
  return ref.id;
}

export async function deleteClimb(ref: DocumentReference): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const { rosterId, ownerRef } = await verifiedOwner(tx, ref);
    if (memberRoster(rosterId)) tx.delete(trainingClimbFeesRef(ref.id));
    tx.update(ownerRef, { retired: true });
    tx.delete(ref);
  });
}
