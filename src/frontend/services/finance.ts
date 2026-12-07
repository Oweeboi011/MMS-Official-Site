// financeSummary: totals per climb for admins, BOT, ExeCom and TCom (firestore.rules); the function writes it, nobody else.
import { doc, getDoc } from 'firebase/firestore/lite';
import { toFinance, type Finance } from '../data/finance';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

export async function loadFinance(): Promise<Finance> {
  return toFinance((await getDoc(doc(firebase().db, 'financeSummary', 'current'))).data());
}

// Admins only (refreshFinanceNow checks the role): rebuild the summary now instead of waiting for the night run.
export async function refreshFinance(): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  await httpsCallable(getFunctions(firebase().app, 'asia-southeast1'), 'refreshFinanceNow')({});
}
