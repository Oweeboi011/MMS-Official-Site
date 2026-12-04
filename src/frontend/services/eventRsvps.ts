// eventRsvps: who is going to / interested in a calendar activity (rules: firestore.rules, ADR 0013).
import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore/lite';
import { isRsvpStatus, rsvpDocId, type Rsvp, type RsvpStatus } from '../data/eventRsvp';
import { firebase } from './firebase';

const IN_LIMIT = 30; // Firestore "in" takes at most 30 values

export async function loadRsvps(eventIds: readonly string[]): Promise<Rsvp[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < eventIds.length; i += IN_LIMIT) chunks.push(eventIds.slice(i, i + IN_LIMIT));
  const snaps = await Promise.all(chunks.map((ids) => getDocs(query(collection(firebase().db, 'eventRsvps'), where('eventId', 'in', ids)))));
  return snaps.flatMap((s) => s.docs.map((d) => d.data())).flatMap((d) =>
    typeof d.eventId === 'string' && typeof d.uid === 'string' && isRsvpStatus(d.status) ? [{ eventId: d.eventId, uid: d.uid, status: d.status }] : []);
}

// roster (name given: BMCM sessions): Going also puts the person on the trainee list; any other answer takes them off.
export async function saveRsvp(uid: string, eventId: string, status: RsvpStatus | null, name: string | null = null): Promise<void> {
  const { db } = firebase();
  const batch = writeBatch(db);
  const ref = doc(db, 'eventRsvps', rsvpDocId(eventId, uid));
  if (status) batch.set(ref, { eventId, uid, status, updatedAt: serverTimestamp() });
  else batch.delete(ref);
  if (name !== null) {
    const mine = doc(db, 'eventParticipants', rsvpDocId(eventId, uid));
    if (status === 'going') batch.set(mine, { eventId, uid, name: name.trim().slice(0, 120) || 'Member', addedBy: uid, updatedAt: serverTimestamp() }, { merge: true }); // keeps TCom's attendance tick
  }
  await batch.commit();
  // Off the list after the answer saves; the rules keep an entry TCom ticked as attended (that one stays).
  if (name !== null && status !== 'going') await deleteDoc(doc(db, 'eventParticipants', rsvpDocId(eventId, uid))).catch(() => undefined);
}
