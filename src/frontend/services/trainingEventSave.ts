import { doc, runTransaction, serverTimestamp, type DocumentReference, type Transaction } from 'firebase/firestore/lite';
import { cleanData, FIELDS, isTrainingEntry } from '../data/contentEntries';
import { eventId } from '../data/eventRsvp';
import { rowsFromForm } from '../data/records';
import { moveLegacyExpenses } from './expenses';
import { firebase } from './firebase';
import { sessionFeesInTransaction, sessionFeesRef } from './trainingSessionFees';

type CalendarData = { title: string; data: Record<string, string>; status: string };
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const validOfficer = (uid: string, name: string, role: string) => uid.length <= 128 && !uid.includes('/') && Boolean(name) && name.length <= 120 && Boolean(role);
const trainingRosterId = (entry: CalendarData) => eventId({ start: entry.data.date ?? '', title: entry.title, course: entry.data.course, rosterId: entry.data.rosterId });

// Officers are shown on the event, not added to its trainee roster; new ones need a linked account.
function checkOfficers(data: Record<string, string>, previous?: Record<string, string>): void {
  const legacy = rowsFromForm(previous?.officers).filter((row) => !text(row.uid)).map((row) => text(row.name).toLowerCase());
  for (const row of rowsFromForm(data.officers)) {
    const uid = text(row.uid);
    const name = text(row.name);
    const role = text(row.role);
    if (!uid && !name && !role) continue;
    if (!uid) {
      const old = legacy.indexOf(name.toLowerCase());
      if (name && old >= 0) { legacy.splice(old, 1); continue; }
      throw new Error('Link an account for each new training officer.');
    }
    if (!validOfficer(uid, name, role)) throw new Error('Each training officer needs a valid account, name and role.');
  }
}

function storedData(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const data: Record<string, string> = {};
  for (const [key, field] of Object.entries(value)) {
    if (typeof field !== 'string') throw new Error('This event contains unrecognized saved data. Ask an admin to review it before editing.');
    data[key] = field;
  }
  return data;
}

function editData(next: Record<string, string>, previous?: Record<string, string>): Record<string, string> {
  if (!previous) return next;
  const known = new Set([...FIELDS.calendar.map((field) => field.key), 'rosterId', 'removed', 'expenses']); // expenses: old public lines, moved on save
  if (Object.keys(previous).some((key) => !known.has(key))) {
    throw new Error('This event contains unrecognized saved data. Ask an admin to review it before editing.');
  }
  const merged = { ...previous, ...next };
  for (const field of FIELDS.calendar) {
    if (previous[field.key]?.trim() && merged[field.key]?.trim() && field.shows && !field.shows(merged)) {
      throw new Error(`Changing this event would remove ${field.label}. Restore the previous type and clear or copy that field first.`);
    }
  }
  return merged;
}

function rosterId(ref: DocumentReference, next: CalendarData, previous?: CalendarData): string {
  if (previous?.data.date && previous.title) return trainingRosterId(previous);
  return next.data.rosterId || `${next.data.date}-${next.data.course === 'bmcm' ? 'm--' : ''}event--${ref.id.toLowerCase()}`;
}

async function prepare(tx: Transaction, ref: DocumentReference, next: CalendarData, previous?: CalendarData) {
  const data = cleanData('calendar', next.data);
  data.rosterId = rosterId(ref, next, previous);
  if (/^\d{4}-\d{2}-\d{2}-m--/.test(data.rosterId) !== (data.course === 'bmcm')) {
    throw new Error('This event cannot switch to or from BMCM while keeping its existing roster. Ask an admin for help.');
  }
  if (isTrainingEntry(data)) checkOfficers(data, previous?.data);
  const ownerRef = doc(firebase().db, 'eventRosterOwners', data.rosterId);
  const owner = await tx.get(ownerRef);
  if (owner.exists() && (owner.data().entryId !== ref.id || owner.data().retired === true)) throw new Error('This roster belongs to another event or was retired. Ask an admin to resolve the conflict.');
  if (!owner.exists() && (previous || next.data.rosterId)) throw new Error('This legacy roster must be verified by an admin before editing.');
  return { data, ownerRef: !owner.exists() ? ownerRef : null, entryId: ref.id };
}

function claimRoster(tx: Transaction, prepared: Awaited<ReturnType<typeof prepare>>) {
  if (prepared.ownerRef) tx.set(prepared.ownerRef, { entryId: prepared.entryId });
}
function previousEntry(snap: { exists: () => boolean; data: () => Record<string, unknown> | undefined }): CalendarData {
  if (!snap.exists()) throw new Error('This event no longer exists.');
  const value = snap.data() ?? {};
  return { title: typeof value.title === 'string' ? value.title : '', data: storedData(value.data), status: typeof value.status === 'string' ? value.status : '' };
}

async function entryForEdit(tx: Transaction, ref: DocumentReference): Promise<CalendarData> {
  const previous = previousEntry(await tx.get(ref));
  if (isTrainingEntry(previous.data)) {
    const fees = await checkedSessionFees(tx, ref.id, previous.data.fees);
    if (fees) previous.data.fees = fees;
  }
  return previous;
}

async function checkedSessionFees(tx: Transaction, entryId: string, legacy?: string): Promise<string> {
  const fees = await sessionFeesInTransaction(tx, entryId);
  if (legacy && fees && legacy !== fees) throw new Error('This session has conflicting public and private fees. Ask an admin to reconcile both schedules before editing or publishing.');
  return fees;
}

export function checkEditVersion(previous: CalendarData | undefined, before: CalendarData | undefined, what = 'event'): void {
  if (!previous || !before) return;
  const keys = Object.keys(previous.data);
  if (previous.title !== before.title || previous.status !== before.status ||
      keys.length !== Object.keys(before.data).length || keys.some((key) => previous.data[key] !== before.data[key])) {
    throw new Error(`This ${what} changed after you opened it. Copy your edits, then reopen the ${what} and try again.`);
  }
}

export async function saveCalendar(ref: DocumentReference, next: CalendarData & { original?: CalendarData }, extra: Record<string, unknown>, exists: boolean): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const previous = exists ? await entryForEdit(tx, ref) : undefined;
    checkEditVersion(previous, next.original);
    const prepared = await prepare(tx, ref, { ...next, data: editData(next.data, previous?.data) }, previous);
    const moveExpenses = await moveLegacyExpenses(tx, ref.id, previous?.data.expenses);
    if (previous?.data.removed) prepared.data.removed = previous.data.removed;
    const { fees, ...data } = prepared.data;
    const body = { ...extra, title: next.title.trim(), data, status: next.status, updatedAt: serverTimestamp() };
    if (exists) tx.update(ref, body);
    else tx.set(ref, body);
    if (fees) tx.set(sessionFeesRef(ref.id), { fees });
    else if (previous?.data.fees) tx.delete(sessionFeesRef(ref.id));
    moveExpenses();
    claimRoster(tx, prepared);
  });
}

export async function reviewCalendar(ref: DocumentReference, status: string, extra: Record<string, unknown>, removed = false): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const previous = previousEntry(await tx.get(ref));
    const legacy = previous.data.fees;
    if (legacy && isTrainingEntry(previous.data)) await checkedSessionFees(tx, ref.id, legacy);
    const prepared = await prepare(tx, ref, { ...previous, status }, previous);
    if ('fees' in previous.data) {
      const { fees, ...data } = previous.data;
      if (fees && !isTrainingEntry(previous.data)) throw new Error('This event has legacy fees but is not marked as training. Ask an admin to review it.');
      if (fees) tx.set(sessionFeesRef(ref.id), { fees });
      tx.update(ref, { ...extra, data: { ...data, rosterId: prepared.data.rosterId, ...(removed && { removed: '1' }) } });
    } else {
      tx.update(ref, { ...extra, 'data.rosterId': prepared.data.rosterId, ...(removed && { 'data.removed': '1' }) });
    }
    claimRoster(tx, prepared);
  });
}

export async function deleteCalendar(ref: DocumentReference): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const previous = previousEntry(await tx.get(ref));
    if (!previous.data.rosterId) throw new Error('This legacy roster must be verified by an admin before deleting.');
    const ownerRef = doc(firebase().db, 'eventRosterOwners', previous.data.rosterId);
    const owner = await tx.get(ownerRef);
    if (!owner.exists() || owner.data().entryId !== ref.id || owner.data().retired === true) {
      throw new Error('This roster ownership could not be verified. Ask an admin for help.');
    }
    tx.update(ownerRef, { retired: true });
    if (isTrainingEntry(previous.data)) tx.delete(sessionFeesRef(ref.id));
    tx.delete(ref);
  });
}
