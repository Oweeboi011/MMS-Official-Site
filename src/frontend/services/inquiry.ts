// Membership inquiry from a signed-in account (owner 2026-12-09: an account comes first); createdAt is server time.
import { Timestamp, addDoc, collection, getDocs, limit, query, serverTimestamp, where } from 'firebase/firestore/lite';
import { inquiryDoc, type InquiryForm } from '../data/inquiry';
import { firebase } from './firebase';
import { firebaseConfigured, writesEnabled } from './firebaseEnv';

export const inquiriesOpen = firebaseConfigured && writesEnabled;

export async function sendInquiry(form: InquiryForm, uid: string): Promise<void> {
  await addDoc(collection(firebase().db, 'inquiries'), { ...inquiryDoc(form, uid), createdAt: serverTimestamp() });
}

// Admin dashboard: inquiries received recently, and how many have no Follow-up yet (admins only, by rules).
// Docs, not a count: Firestore can't query a missing field; a month of inquiries is small.
export async function recentInquiries(days = 30): Promise<{ recent: number; open: number }> {
  const since = Timestamp.fromMillis(Date.now() - days * 86_400_000);
  const snap = await getDocs(query(collection(firebase().db, 'inquiries'), where('createdAt', '>=', since), limit(300)));
  return { recent: snap.size, open: snap.docs.filter((d) => !d.data().followUp).length };
}
