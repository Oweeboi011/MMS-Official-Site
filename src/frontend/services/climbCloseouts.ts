import { getFunctions, httpsCallable } from 'firebase/functions';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore/lite';
import { historicalMissingCloseouts, toCloseoutReport, type CloseoutReport } from '../data/climbCloseout';
import type { Doc } from '../lib/firestoreRest';
import type { detailsInput } from '../data/closeoutTemplate';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

export async function loadCloseout(climbId: string): Promise<CloseoutReport | null> {
  const snapshot = await getDoc(doc(firebase().db, 'climbCloseouts', climbId));
  return snapshot.exists() ? toCloseoutReport(snapshot.id, snapshot.data()) : null;
}

export async function loadCloseouts(): Promise<CloseoutReport[]> {
  const [reportsSnapshot, climbsSnapshot] = await Promise.all([
    getDocs(collection(firebase().db, 'climbCloseouts')),
    getDocs(query(collection(firebase().db, 'climbs'), where('status', '==', 'completed'))),
  ]);
  const reports = reportsSnapshot.docs.map((item) => toCloseoutReport(item.id, item.data() as Doc));
  const knownIds = new Set(reports.map((report) => report.climbId));
  const historical = historicalMissingCloseouts(
    climbsSnapshot.docs.map((item) => ({ id: item.id, data: item.data() as Doc })),
    knownIds,
  );
  return [...reports, ...historical];
}

function callable<I>(name: string) {
  return httpsCallable<I, { success: boolean }>(getFunctions(firebase().app, 'asia-southeast1'), name);
}

export async function saveCloseout(input: {
  climbId: string;
  status: 'draft' | 'submitted';
  requestId: string;
  expectedRevision: number;
  narrative: string;
  actualDates: string;
  actualLocation: string;
  actualItinerary: string;
  feedback: string;
  attendance: string[];
  attendanceConfirmed: boolean;
  details: ReturnType<typeof detailsInput>;
  handoverDate: string;
  recipient: string;
}): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await callable<typeof input>('recordClimbCloseout')(input);
}

export async function reviewCloseout(input: {
  climbId: string;
  submissionVersion: number;
  outcome: 'approved' | 'changes_requested';
  note: string;
  confirmHandover: boolean;
}): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await callable<typeof input>('reviewClimbCloseout')(input);
}
