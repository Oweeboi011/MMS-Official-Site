// Membership inquiry from a signed-in account (owner 2026-12-09: an account comes first); createdAt is server time.
import { addDoc, collection, serverTimestamp } from 'firebase/firestore/lite';
import { inquiryDoc, type InquiryForm } from '../data/inquiry';
import { firebase } from './firebase';
import { firebaseConfigured, writesEnabled } from './firebaseEnv';

export const inquiriesOpen = firebaseConfigured && writesEnabled;

export async function sendInquiry(form: InquiryForm, uid: string): Promise<void> {
  await addDoc(collection(firebase().db, 'inquiries'), { ...inquiryDoc(form, uid), createdAt: serverTimestamp() });
}
