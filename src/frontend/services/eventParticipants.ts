// eventParticipants: a training session's trainees (rules: firestore.rules). Calendar editors add anyone by name,
// with or without an account.
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore/lite';
import { firebase } from './firebase';

export interface Participant { id: string; uid: string; name: string; attended: boolean }

export async function loadParticipants(eventId: string): Promise<Participant[]> {
  const snap = await getDocs(query(collection(firebase().db, 'eventParticipants'), where('eventId', '==', eventId)));
  return snap.docs
    .map((d) => ({ id: d.id, uid: String(d.data().uid ?? ''), name: String(d.data().name ?? ''), attended: d.data().attended === true }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const suffix = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');

// Added by an organizer: an account (fixed id per person, so no doubles) or just a name.
export async function addParticipant(eventId: string, name: string, by: string, uid = ''): Promise<void> {
  const ref = doc(firebase().db, 'eventParticipants', uid ? `${eventId}__${uid}` : `${eventId}__o-${suffix()}`);
  if (uid && (await getDoc(ref)).exists()) return; // already listed: nothing to add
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

// Officers and speakers ticked Attended, by account: apart from the trainee roster (rules: eventStaffAttendance).
const staffAttendance = (eventId: string, uid: string) => doc(firebase().db, 'eventStaffAttendance', `${eventId}__${uid}`);

export async function loadStaffAttended(eventId: string): Promise<string[]> {
  const snap = await getDocs(query(collection(firebase().db, 'eventStaffAttendance'), where('eventId', '==', eventId)));
  return snap.docs.map((d) => String(d.data().uid ?? ''));
}

export const setStaffAttended = (eventId: string, uid: string, by: string, attended: boolean): Promise<void> =>
  (attended ? setDoc(staffAttendance(eventId, uid), { eventId, uid, addedBy: by, updatedAt: serverTimestamp() }) : deleteDoc(staffAttendance(eventId, uid)));

export async function removeParticipant(p: Participant): Promise<void> {
  await deleteDoc(doc(firebase().db, 'eventParticipants', p.id));
}
