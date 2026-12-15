// TCom tracker reads and writes (rules: firestore.rules eventParticipants, traineeRecords).
import { collection, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore/lite';
import type { Attendance, TraineeRecord } from '../data/traineeTracker';
import { firebase } from './firebase';

const IN_LIMIT = 30; // Firestore "in" takes at most 30 values

export async function loadAttendance(eventIds: readonly string[]): Promise<Attendance[]> {
  const { db } = firebase();
  const chunks: string[][] = [];
  for (let i = 0; i < eventIds.length; i += IN_LIMIT) chunks.push(eventIds.slice(i, i + IN_LIMIT));
  const snaps = await Promise.all(chunks.map((ids) => getDocs(query(collection(db, 'eventParticipants'), where('eventId', 'in', ids)))));
  return snaps.flatMap((s) => s.docs.map((d) => {
    const v = d.data();
    return { id: d.id, eventId: String(v.eventId ?? ''), uid: String(v.uid ?? ''), name: String(v.name ?? ''), attended: v.attended === true };
  }));
}

export const setAttended = (entryId: string, attended: boolean) =>
  updateDoc(doc(firebase().db, 'eventParticipants', entryId), { attended, updatedAt: serverTimestamp() });

export async function loadRecords(year: string): Promise<TraineeRecord[]> {
  const snap = await getDocs(query(collection(firebase().db, 'traineeRecords'), where('year', '==', year)));
  return snap.docs.map((d) => ({ key: String(d.data().key ?? ''), ready: d.data().ready === true, oathEventId: String(d.data().oathEventId ?? ''), oathTaken: d.data().oathTaken === true }));
}

// oathTaken only when ticked: records stay writable under rules that predate the field.
export const saveRecord = (year: string, by: string, r: TraineeRecord & { name: string }) =>
  setDoc(doc(firebase().db, 'traineeRecords', `${year}__${r.key}`), { year, key: r.key, name: r.name, ready: r.ready, oathEventId: r.oathEventId, ...(r.oathTaken ? { oathTaken: true } : {}), updatedBy: by, updatedAt: serverTimestamp() });
