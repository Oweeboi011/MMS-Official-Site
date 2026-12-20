import { doc, getDoc, type Transaction } from 'firebase/firestore/lite';
import type { Entry } from '../data/contentEntries';
import { isTrainingEntry } from '../data/contentEntries';
import { firebase } from './firebase';

export const sessionFeesRef = (entryId: string) => doc(firebase().db, 'trainingSessionFees', entryId);

export async function loadSessionFees(entryId: string): Promise<string> {
  const privateFees = readFees((await getDoc(sessionFeesRef(entryId))).data());
  if (privateFees) return privateFees;
  const legacy = (await getDoc(doc(firebase().db, 'contentEntries', entryId))).data()?.data;
  return readFees(legacy);
}

export async function withSessionFees(entry: Entry): Promise<Entry> {
  if (entry.page !== 'calendar' || !isTrainingEntry(entry.data)) return entry;
  const fees = readFees((await getDoc(sessionFeesRef(entry.id))).data());
  return fees ? { ...entry, data: { ...entry.data, fees } } : entry;
}

export async function sessionFeesInTransaction(tx: Transaction, entryId: string): Promise<string> {
  return readFees((await tx.get(sessionFeesRef(entryId))).data());
}

function readFees(data: unknown): string {
  return data && typeof data === 'object' && 'fees' in data && typeof data.fees === 'string' ? data.fees : '';
}
