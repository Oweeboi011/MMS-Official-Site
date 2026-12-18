import { doc, runTransaction, serverTimestamp, type DocumentReference, type Transaction } from 'firebase/firestore/lite';
import { cleanData, FIELDS, isTrainingEntry } from '../data/contentEntries';
import { eventId } from '../data/eventRsvp';
import { rowsFromForm } from '../data/records';
import type { Account } from './auth';
import { firebase } from './firebase';

type CalendarData = { title: string; data: Record<string, string>; status: string };
interface TrainingOfficer { uid: string; name: string }
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const validOfficer = (uid: string, name: string, role: string) => uid.length <= 128 && !uid.includes('/') && Boolean(name) && name.length <= 120 && Boolean(role);
const trainingRosterId = (entry: CalendarData) => eventId({ start: entry.data.date ?? '', title: entry.title, course: entry.data.course, rosterId: entry.data.rosterId });

function trainingOfficers(data: Record<string, string>, previous?: Record<string, string>): TrainingOfficer[] {
  const legacy = rowsFromForm(previous?.officers).filter((row) => !text(row.uid)).map((row) => text(row.name).toLowerCase());
  const officers = new Map<string, TrainingOfficer>();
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
    officers.set(uid, { uid, name });
  }
  return [...officers.values()];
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
  const known = new Set([...FIELDS.calendar.map((field) => field.key), 'rosterId', 'removed']);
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

async function prepare(tx: Transaction, account: Account, ref: DocumentReference, next: CalendarData, previous?: CalendarData) {
  const data = cleanData('calendar', next.data);
  data.rosterId = rosterId(ref, next, previous);
  if (/^\d{4}-\d{2}-\d{2}-m--/.test(data.rosterId) !== (data.course === 'bmcm')) {
    throw new Error('This event cannot switch to or from BMCM while keeping its existing roster. Ask an admin for help.');
  }
  const officers = isTrainingEntry(data) ? trainingOfficers(data, previous?.data) : [];
  const db = firebase().db;
  const ownerRef = doc(db, 'eventRosterOwners', data.rosterId);
  const targets = next.status === 'published' ? officers.map((officer) => ({
    officer, ref: doc(db, 'eventParticipants', `${data.rosterId}__${officer.uid}`),
  })) : [];
  const [owner, existing] = await Promise.all([
    tx.get(ownerRef),
    Promise.all(targets.map((target) => tx.get(target.ref))),
  ]);
  if (owner.exists() && (owner.data().entryId !== ref.id || owner.data().retired === true)) throw new Error('This roster belongs to another event or was retired. Ask an admin to resolve the conflict.');
  if (!owner.exists() && (previous || next.data.rosterId)) throw new Error('This legacy roster must be verified by an admin before editing.');
  return { data, targets: targets.filter((_, i) => !existing[i].exists()), account, ownerRef: !owner.exists() ? ownerRef : null, entryId: ref.id };
}

function addOfficers(tx: Transaction, prepared: Awaited<ReturnType<typeof prepare>>) {
  if (prepared.ownerRef) tx.set(prepared.ownerRef, { entryId: prepared.entryId });
  for (const { ref, officer } of prepared.targets) {
    tx.set(ref, { eventId: prepared.data.rosterId, uid: officer.uid, name: officer.name, addedBy: prepared.account.uid, updatedAt: serverTimestamp() });
  }
}

function previousEntry(snap: { exists: () => boolean; data: () => Record<string, unknown> | undefined }): CalendarData {
  if (!snap.exists()) throw new Error('This event no longer exists.');
  const value = snap.data() ?? {};
  return { title: typeof value.title === 'string' ? value.title : '', data: storedData(value.data), status: typeof value.status === 'string' ? value.status : '' };
}

export async function saveCalendar(account: Account, ref: DocumentReference, next: CalendarData & { original?: CalendarData }, extra: Record<string, unknown>, exists: boolean): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const previous = exists ? previousEntry(await tx.get(ref)) : undefined;
    if (previous && next.original) {
      const before = next.original;
      const keys = Object.keys(previous.data);
      if (previous.title !== before.title || previous.status !== before.status ||
          keys.length !== Object.keys(before.data).length || keys.some((key) => previous.data[key] !== before.data[key])) {
        throw new Error('This event changed after you opened it. Copy your edits, then reopen the event and try again.');
      }
    }
    const prepared = await prepare(tx, account, ref, { ...next, data: editData(next.data, previous?.data) }, previous);
    if (previous?.data.removed) prepared.data.removed = previous.data.removed;
    const body = { ...extra, title: next.title.trim(), data: prepared.data, status: next.status, updatedAt: serverTimestamp() };
    if (exists) tx.update(ref, body);
    else tx.set(ref, body);
    addOfficers(tx, prepared);
  });
}

export async function reviewCalendar(account: Account, ref: DocumentReference, status: string, extra: Record<string, unknown>): Promise<void> {
  await runTransaction(firebase().db, async (tx) => {
    const previous = previousEntry(await tx.get(ref));
    const prepared = await prepare(tx, account, ref, { ...previous, status }, previous);
    tx.update(ref, { ...extra, ...(prepared.data.rosterId && { 'data.rosterId': prepared.data.rosterId }) });
    addOfficers(tx, prepared);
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
    tx.delete(ref);
  });
}
