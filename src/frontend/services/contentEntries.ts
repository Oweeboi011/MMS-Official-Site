// contentEntries: officers submit page data, reviewers publish (rules: firestore.rules, ADR 0010).
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore/lite';
import { cleanData, toEntry, type Entry, type EntryStatus } from '../data/contentEntries';
import type { ContentPage } from '../data/contentRights';
import { logAudit } from './auditLog';
import type { Account } from './auth';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

const entries = () => collection(firebase().db, 'contentEntries');
const newestFirst = (rows: Entry[]) => [...rows].sort((a, b) => b.updatedAt - a.updatedAt);

export const ENTRY_LIMIT = 300;

// Reviewers read every entry; anyone else only their own (a query must match the rule).
export async function loadEntries(account: Account, reviewer: boolean): Promise<Entry[]> {
  const q = reviewer ? query(entries(), orderBy('updatedAt', 'desc'), limit(ENTRY_LIMIT)) : query(entries(), where('submittedBy', '==', account.uid), limit(ENTRY_LIMIT));
  return newestFirst((await getDocs(q)).docs.map((d) => toEntry(d.id, d.data())));
}

// One entry, for "Edit event" on the calendar. Missing → null.
export async function loadEntry(id: string): Promise<Entry | null> {
  const snap = await getDoc(doc(firebase().db, 'contentEntries', id));
  return snap.exists() ? toEntry(snap.id, snap.data()) : null;
}

export interface EntryInput { id?: string; page: ContentPage; title: string; data: Record<string, string>; status: EntryStatus }

function entrySaveError(e: unknown, page: ContentPage): unknown {
  if (page === 'calendar' && typeof e === 'object' && e !== null && 'code' in e && (e.code === 'permission-denied' || e.code === 'firestore/permission-denied')) {
    return new Error('The database denied this event save (permission-denied). Your account may not have access, or the deployed Firestore rules may reject the event fields. The database does not identify the exact reason; ask an admin to check your access and deployed rules.', { cause: e });
  }
  return e;
}

export async function saveEntry(account: Account, input: EntryInput, reviewer: boolean): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const body = { title: input.title.trim(), data: cleanData(input.page, input.data), status: input.status, updatedAt: serverTimestamp() };
  const publishing = input.status === 'published';
  const write = input.id
    ? updateDoc(doc(firebase().db, 'contentEntries', input.id), { ...body, ...(publishing ? { publishedAt: serverTimestamp() } : {}), ...(reviewer && publishing ? { reviewedBy: account.uid } : {}) })
    : addDoc(entries(), {
        ...body, page: input.page, submittedBy: account.uid, submittedByName: account.name || account.email, createdAt: serverTimestamp(),
        ...(publishing ? { publishedAt: serverTimestamp() } : {}), ...(reviewer && publishing ? { reviewedBy: account.uid } : {}),
      });
  await write.catch((e: unknown) => { throw entrySaveError(e, input.page); });
  await logAudit({ action: `content ${input.id ? 'edited' : 'submitted'} (${input.status})`, targetType: 'content', targetId: input.id ?? input.page, targetLabel: input.title, details: input.page });
}

// Publish, reject with a note, or take a published entry back to draft. Rules let only reviewers set reviewedBy.
export async function reviewEntry(account: Account, entry: Entry, status: EntryStatus, reviewer: boolean, note = ''): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const decided = {
    status, updatedAt: serverTimestamp(),
    ...(reviewer || note ? { note: note.trim().slice(0, 500) } : {}), // keep a reviewer's note when the submitter publishes
    ...(reviewer ? { reviewedBy: account.uid } : {}), ...(status === 'published' ? { publishedAt: serverTimestamp() } : {}),
  };
  await updateDoc(doc(firebase().db, 'contentEntries', entry.id), decided);
  await logAudit({ action: `content ${status}`, targetType: 'content', targetId: entry.id, targetLabel: entry.title, details: entry.page });
}

export async function removeEntry(entry: Entry): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await deleteDoc(doc(firebase().db, 'contentEntries', entry.id));
  await logAudit({ action: 'content deleted', targetType: 'content', targetId: entry.id, targetLabel: entry.title, details: entry.page });
}

// Admin "Remove event". A planned event is kept as a removed entry, so its sample doesn't come back; others are deleted.
export async function removeCalendarEvent(account: Account, e: { entryId?: string; title: string }, draft: { title: string; data: Record<string, string> }, planned: boolean): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const stamp = { status: 'published', updatedAt: serverTimestamp(), reviewedBy: account.uid };
  if (e.entryId && !planned) await deleteDoc(doc(firebase().db, 'contentEntries', e.entryId));
  else if (e.entryId) await updateDoc(doc(firebase().db, 'contentEntries', e.entryId), { 'data.removed': '1', ...stamp });
  else {
    await addDoc(entries(), {
      page: 'calendar', title: draft.title, data: { ...cleanData('calendar', draft.data), removed: '1' }, ...stamp,
      submittedBy: account.uid, submittedByName: account.name || account.email, createdAt: serverTimestamp(), publishedAt: serverTimestamp(),
    });
  }
  await logAudit({ action: 'calendar event removed', targetType: 'content', targetId: e.entryId ?? 'calendar', targetLabel: e.title, details: 'calendar' });
}
