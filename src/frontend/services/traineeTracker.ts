// TCom tracker reads and writes (rules: firestore.rules eventParticipants, traineeRecords).
import { collection, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore/lite';
import type { InductionRecord } from '../data/induction';
import { outstandingAfterVerification } from '../data/adminRegistrations';
import type { Attendance, Due, TraineeRecord } from '../data/traineeTracker';
import { climbRegistrations } from './adminRegistrations';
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

// Rules let admins and TCom read a Training record's registrations; pending and confirmed ones can owe.
export async function loadDues(recordIds: readonly string[]): Promise<Due[]> {
  const regs = (await Promise.all(recordIds.map(climbRegistrations))).flat();
  return regs.filter((r) => r.status === 'pending' || r.status === 'confirmed')
    .map((r) => ({ uid: String(r.raw.userId ?? ''), recordId: r.climbId, record: r.title, amount: outstandingAfterVerification(r) }))
    .filter((d) => d.uid && d.amount > 0);
}

export const setAttended = (entryId: string, attended: boolean) =>
  updateDoc(doc(firebase().db, 'eventParticipants', entryId), { attended, updatedAt: serverTimestamp() });

export async function loadRecords(year: string): Promise<TraineeRecord[]> {
  const snap = await getDocs(query(collection(firebase().db, 'traineeRecords'), where('year', '==', year)));
  return snap.docs.map((d) => recordOf(d.data()));
}

const recordOf = (v: Record<string, unknown>): InductionRecord => ({
  year: String(v.year ?? ''), key: String(v.key ?? ''), name: String(v.name ?? ''), ready: v.ready === true, oathEventId: String(v.oathEventId ?? ''),
  oathTaken: v.oathTaken === true, inducted: v.inducted === true, inductedAt: String(v.inductedAt ?? ''),
});

// Everyone ready for induction or the oath, every batch.
export async function loadInduction(): Promise<InductionRecord[]> {
  const snap = await getDocs(query(collection(firebase().db, 'traineeRecords'), where('ready', '==', true)));
  return snap.docs.map((d) => recordOf(d.data()));
}

// Optional fields only when set: records stay writable under rules that predate them.
export const saveRecord = (year: string, by: string, r: TraineeRecord & { name: string }) =>
  setDoc(doc(firebase().db, 'traineeRecords', `${year}__${r.key}`), {
    year, key: r.key, name: r.name, ready: r.ready, oathEventId: r.oathEventId, ...(r.oathTaken ? { oathTaken: true } : {}),
    ...(r.inducted ? { inducted: true, inductedAt: (r.inductedAt ?? '').trim().slice(0, 200) } : {}), updatedBy: by, updatedAt: serverTimestamp(),
  });
