import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { contactCodec, toSheet, type ContactSheet } from '../data/climbContacts';
import type { RecordRow } from '../data/records';
import { logAudit } from './auditLog';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

// climbContacts: admins write, MMS members and admins read (rules).
export async function loadContacts(climbId: string): Promise<ContactSheet> {
  const snap = await getDoc(doc(firebase().db, 'climbContacts', climbId));
  return toSheet(climbId, snap.data() ?? {});
}

export async function loadAllContacts(): Promise<ContactSheet[]> {
  const snap = await getDocs(query(collection(firebase().db, 'climbContacts'), limit(300)));
  return snap.docs.map((d) => toSheet(d.id, d.data()));
}

export async function saveContacts(climbId: string, title: string, rows: RecordRow[]): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const contacts = contactCodec.encode(rows);
  await setDoc(doc(firebase().db, 'climbContacts', climbId), { title, contacts, updatedAt: serverTimestamp() });
  await logAudit({ action: 'climb contacts saved', targetType: 'climb', targetId: climbId, targetLabel: title, details: `${(contacts as unknown[]).length} contacts` });
}
