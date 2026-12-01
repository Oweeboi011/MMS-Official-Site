// eventRsvps: who is going to / interested in a calendar activity (rules: firestore.rules, ADR 0013).
import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore/lite';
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

export async function saveRsvp(uid: string, eventId: string, status: RsvpStatus | null): Promise<void> {
  const ref = doc(firebase().db, 'eventRsvps', rsvpDocId(eventId, uid));
  if (status) await setDoc(ref, { eventId, uid, status, updatedAt: serverTimestamp() });
  else await deleteDoc(ref);
}
