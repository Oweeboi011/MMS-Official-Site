// financeSummary: totals per climb for admins, ExeCom and TCom (firestore.rules); the function writes it, nobody else.
import { doc, getDoc } from 'firebase/firestore/lite';
import { toFinance, type Finance } from '../data/finance';
import { firebase } from './firebase';

export async function loadFinance(): Promise<Finance> {
  return toFinance((await getDoc(doc(firebase().db, 'financeSummary', 'current'))).data());
}
