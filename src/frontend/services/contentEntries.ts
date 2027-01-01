// contentEntries: officers submit page data, reviewers publish (rules: firestore.rules, ADR 0010).
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore/lite';
import { cleanData, toEntry, type Entry, type EntryStatus } from '../data/contentEntries';
import { isContentReviewer, type ContentPage } from '../data/contentRights';
import { logAudit } from './auditLog';
import type { Account } from './auth';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { checkEditVersion, deleteCalendar, reviewCalendar, saveCalendar } from './trainingEventSave';
import { withSessionFees } from './trainingSessionFees';

const entries = () => collection(firebase().db, 'contentEntries');
const newCalendarRef = (data: Record<string, string>) => data.rosterId ? doc(entries(), `sample--${data.rosterId}`) : doc(entries());
const newestFirst = (rows: Entry[]) => [...rows].sort((a, b) => b.updatedAt - a.updatedAt);

export const ENTRY_LIMIT = 300;

// Reviewers read every entry; anyone else only their own (a query must match the rule).
export async function loadEntries(account: Account, reviewer: boolean): Promise<Entry[]> {
  const q = reviewer ? query(entries(), orderBy('updatedAt', 'desc'), limit(ENTRY_LIMIT)) : query(entries(), where('submittedBy', '==', account.uid), limit(ENTRY_LIMIT));
  return newestFirst((await getDocs(q)).docs.map((d) => toEntry(d.id, d.data())));
}

// One entry, for "Edit event" on the calendar. Missing → null.
export async function loadEntry(id: string, account: Account): Promise<Entry | null> {
  const snap = await getDoc(doc(firebase().db, 'contentEntries', id));
  if (!snap.exists()) return null;
  const entry = toEntry(snap.id, snap.data());
  const person = { role: account.role, groups: account.groups ?? [] };
  return isContentReviewer(person) || (account.uid === entry.submittedBy && person.groups.includes('tcom')) ? withSessionFees(entry) : entry;
}

export interface EntryInput { id?: string; page: ContentPage; title: string; data: Record<string, string>; status: EntryStatus; original?: Pick<Entry, 'title' | 'data' | 'status'> }

function entrySaveError(e: unknown, page: ContentPage): unknown {
  if (page === 'calendar' && typeof e === 'object' && e !== null && 'code' in e && (e.code === 'permission-denied' || e.code === 'firestore/permission-denied')) {
    return new Error('The database denied this event save (permission-denied). Your account may not have access, or the deployed Firestore rules may reject the event fields. The database does not identify the exact reason; ask an admin to check your access and deployed rules.', { cause: e });
  }
  return e;
}

function saveMetadata(account: Account, input: EntryInput, reviewer: boolean) {
  const publishing = input.status === 'published';
  return {
    ...(input.id ? {} : { page: input.page, submittedBy: account.uid, submittedByName: account.name || account.email, createdAt: serverTimestamp() }),
    ...(publishing ? { publishedAt: serverTimestamp() } : {}), ...(reviewer && publishing ? { reviewedBy: account.uid } : {}),
  };
}

function writeEntry(account: Account, input: EntryInput, reviewer: boolean) {
  const extra = saveMetadata(account, input, reviewer);
  if (input.page === 'calendar') {
    const ref = input.id ? doc(firebase().db, 'contentEntries', input.id) : newCalendarRef(input.data);
    return saveCalendar(ref, input, extra, Boolean(input.id));
  }
  const body = { title: input.title.trim(), data: cleanData(input.page, input.data), status: input.status, updatedAt: serverTimestamp(), ...extra };
  if (!input.id) return addDoc(entries(), body);
  const ref = doc(firebase().db, 'contentEntries', input.id);
  return runTransaction(firebase().db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('This entry no longer exists.');
    checkEditVersion(toEntry(snap.id, snap.data()), input.original, 'entry');
    tx.update(ref, body);
  });
}

export async function saveEntry(account: Account, input: EntryInput, reviewer: boolean): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  if (input.id && !input.original) throw new Error('Reopen this entry before editing so its existing information can be checked.');
  const write = writeEntry(account, input, reviewer);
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
  if (entry.page === 'calendar' && status === 'published') await reviewCalendar(doc(firebase().db, 'contentEntries', entry.id), status, decided);
  else await updateDoc(doc(firebase().db, 'contentEntries', entry.id), decided);
  await logAudit({ action: `content ${status}`, targetType: 'content', targetId: entry.id, targetLabel: entry.title, details: entry.page });
}

export async function removeEntry(entry: Entry): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const ref = doc(firebase().db, 'contentEntries', entry.id);
  if (entry.page === 'calendar') await deleteCalendar(ref);
  else await deleteDoc(ref);
  await logAudit({ action: 'content deleted', targetType: 'content', targetId: entry.id, targetLabel: entry.title, details: entry.page });
}

// Admin "Remove event". A planned event is kept as a removed entry, so its sample doesn't come back; others are deleted.
export async function removeCalendarEvent(account: Account, e: { entryId?: string; title: string }, draft: { title: string; data: Record<string, string> }, planned: boolean): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const stamp = { status: 'published', updatedAt: serverTimestamp(), reviewedBy: account.uid };
  if (e.entryId && !planned) await deleteCalendar(doc(firebase().db, 'contentEntries', e.entryId));
  else if (e.entryId) await reviewCalendar(doc(firebase().db, 'contentEntries', e.entryId), 'published', stamp, true);
  else {
    const ref = newCalendarRef(draft.data);
    const data = cleanData('calendar', draft.data);
    delete data.fees;
    await setDoc(ref, {
      page: 'calendar', title: draft.title, data: { ...data, removed: '1' }, ...stamp,
      submittedBy: account.uid, submittedByName: account.name || account.email, createdAt: serverTimestamp(), publishedAt: serverTimestamp(),
    });
  }
  await logAudit({ action: 'calendar event removed', targetType: 'content', targetId: e.entryId ?? 'calendar', targetLabel: e.title, details: 'calendar' });
}
