// eventParticipants: a training session's trainees (rules: firestore.rules). Members join with Going on BMCM
// sessions (eventRsvps.saveRsvp); calendar editors add anyone by name, with or without an account.
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore/lite';
import { firebase } from './firebase';

export interface Participant { id: string; uid: string; name: string }

export async function loadParticipants(eventId: string): Promise<Participant[]> {
  const snap = await getDocs(query(collection(firebase().db, 'eventParticipants'), where('eventId', '==', eventId)));
  return snap.docs
    .map((d) => ({ id: d.id, uid: String(d.data().uid ?? ''), name: String(d.data().name ?? '') }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const suffix = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');

// Added by an organizer: an account (same id as the member's own Going entry, so no doubles) or just a name.
export async function addParticipant(eventId: string, name: string, by: string, uid = ''): Promise<void> {
  const ref = doc(firebase().db, 'eventParticipants', uid ? `${eventId}__${uid}` : `${eventId}__o-${suffix()}`);
  if (uid && (await getDoc(ref)).exists()) return; // already listed (e.g. pressed Going meanwhile): nothing to add
  await setDoc(ref, { eventId, uid, name: name.trim(), addedBy: by, updatedAt: serverTimestamp() });
}

export interface AccountName { uid: string; name: string; member: boolean; stage: string }

// Names of site accounts for calendar editors (listAccountNames function: no emails). Cached until a page reload.
let names: Promise<AccountName[]> | null = null;
export function accountNames(): Promise<AccountName[]> {
  names ??= import('firebase/functions').then(({ getFunctions, httpsCallable }) =>
    httpsCallable<void, { accounts: AccountName[] }>(getFunctions(firebase().app, 'asia-southeast1'), 'listAccountNames')())
    .then((r) => r.data.accounts, (e: unknown) => { names = null; throw e; });
  return names;
}

// A member's row goes with their Going answer, so the list and the count agree.
export async function removeParticipant(p: Participant): Promise<void> {
  const { db } = firebase();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'eventParticipants', p.id));
  if (p.uid) batch.delete(doc(db, 'eventRsvps', p.id));
  await batch.commit();
}
