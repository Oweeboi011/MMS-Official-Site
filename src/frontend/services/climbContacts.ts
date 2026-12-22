import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { contactCodec, DIRECTORY_ID, toSheet, type ContactSheet } from '../data/climbContacts';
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

// Contacts page's own list (not tied to a climb), for future reference.
export async function saveDirectory(rows: RecordRow[]): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const contacts = contactCodec.encode(rows);
  await setDoc(doc(firebase().db, 'climbContacts', DIRECTORY_ID), { title: 'Contacts page', contacts, updatedAt: serverTimestamp() });
  await logAudit({ action: 'contacts directory saved', targetType: 'content', targetId: DIRECTORY_ID, targetLabel: 'Contacts page', details: `${(contacts as unknown[]).length} contacts` });
}

// Saves each changed sheet back where it lives (the Contacts page's own list or a climb).
export async function saveSheets(sheets: ContactSheet[]): Promise<void> {
  for (const s of sheets) {
    if (s.climbId === DIRECTORY_ID) await saveDirectory(s.rows);
    else await saveContacts(s.climbId, s.title, s.rows);
  }
}
