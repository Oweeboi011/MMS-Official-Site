// Your own memberDetails/{uid} (rules: owner or admin; hasOnly the known fields).
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { toDetails, toPatch, type Details } from '../data/memberDetails';
import { logAudit } from './auditLog';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

export async function myDetails(uid: string): Promise<Details> {
  return toDetails((await getDoc(doc(firebase().db, 'memberDetails', uid))).data());
}

export async function saveMyDetails(uid: string, details: Details): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(doc(firebase().db, 'memberDetails', uid), { ...Object.fromEntries(Object.entries(toPatch(details)).map(([k, v]) => [k, v ?? deleteField()])), updatedAt: serverTimestamp() }, { merge: true });
}

// The raw saved record, for starting a registration (it also carries memberType, which My details leaves alone).
export async function savedForRegistration(uid: string): Promise<Record<string, unknown>> {
  return (await getDoc(doc(firebase().db, 'memberDetails', uid))).data() ?? {};
}

// Nicknames for a list of accounts (rules: admins), so officers can tell trainees apart. One audit entry per load.
export async function nicknames(uids: readonly string[], context: string): Promise<Record<string, string>> {
  const docs = await Promise.all(uids.map((uid) => getDoc(doc(firebase().db, 'memberDetails', uid))));
  void logAudit({ action: 'viewed nicknames', targetType: 'user', targetId: context, targetLabel: `${uids.length} accounts` });
  return Object.fromEntries(docs.map((d, i) => [uids[i], String(d.data()?.nickname ?? '').trim()]).filter(([, n]) => n));
}
