import { Timestamp, addDoc, collection, deleteDoc, deleteField, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, where } from 'firebase/firestore/lite';
import { intakeKeys, intakeOf } from '../data/trainingIntake';
import { fixedFields, fromForm, toForm, type CollectionSpec, type FormValues } from '../data/siteSchemas';
import { firebase } from './firebase';
import { manilaDay } from '../lib/manila';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { forgetPublicData } from './publicData';
import { deleteClimb, saveClimb } from './climbRoster';
import { withTrainingClimbFees } from './trainingClimbFees';

export interface Row {
  id: string;
  data: Record<string, unknown>;
}

// Capped: public writes (inquiries) must not turn every tab open into an unbounded billed read.
export const MAX_ROWS = 200;

export async function listRows(spec: CollectionSpec): Promise<Row[]> {
  const order = spec.orderBy ? [orderBy(spec.orderBy.field, spec.orderBy.desc ? 'desc' : 'asc')] : [];
  const filter = spec.where ? [where(spec.where.field, '==', spec.where.value)] : [];
  const snap = await getDocs(query(collection(firebase().db, spec.id), ...filter, ...order, limit(MAX_ROWS)));
  return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
}

export async function listTrainingRecords(): Promise<Row[]> {
  const snap = await getDocs(query(collection(firebase().db, 'climbs'), where('type', '==', 'training'), limit(MAX_ROWS + 1)));
  if (snap.docs.length > MAX_ROWS) throw new Error('Too many training records to list. Ask an admin for help.');
  return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
}

export function loadEditableRow(spec: CollectionSpec, row: Row): Promise<Record<string, unknown>> {
  return spec.id === 'climbs' ? withTrainingClimbFees(row.id, row.data) : Promise.resolve(row.data);
}

// Edits merge (keeps fields the form doesn't show, e.g. reviews.feedbackId); blanked fields are deleted.
function assertWritable() {
  if (!writesEnabled) throw new Error(readOnlyMessage);
}

function omitLocked(fields: Record<string, unknown>, locked: string[]) {
  for (const key of locked) {
    const [head, tail] = key.split('.');
    if (!tail) delete fields[head];
    else if (fields[head] && typeof fields[head] === 'object') delete (fields[head] as Record<string, unknown>)[tail];
  }
}

function trainingFees(spec: CollectionSpec, values: FormValues, encoded: unknown, loaded?: unknown[]) {
  // The records codec fills defaults and stringifies amounts even when no fee was edited.
  if (loaded && values.fees === toForm(spec, { fees: loaded }).fees) return loaded;
  return Array.isArray(encoded) ? encoded : [];
}

// One value, not the form's two parts: BMCM keeps no session, and a new record takes no deleteField.
function setIntake(data: Record<string, unknown>, values: FormValues, editing: boolean) {
  const intake = intakeOf(values);
  if (!editing) {
    if (intake) data.trainingIntake = intake;
    return;
  }
  const dropped = intake?.course === 'bmcm' ? { bmcProperEntryId: deleteField() } : {};
  data.trainingIntake = intake ? { ...intake, ...dropped } : deleteField();
}

// Planned, dates to follow: a null start keeps it in date-ordered admin lists; its roster ID takes today's date.
function climbStart(values: FormValues, data: Record<string, unknown>): string {
  const start = String(values.startDate ?? '');
  if (start) return start;
  data.startDate = null;
  return manilaDay(new Date());
}

export async function saveRow(spec: CollectionSpec, id: string | null, values: FormValues, locked: string[] = [], loadedFees?: unknown[]): Promise<string> {
  assertWritable();
  const { db } = firebase();
  const docId = spec.singleton ?? id;
  const fields = fromForm(spec, values, Timestamp.fromDate, docId ? deleteField() : undefined);
  const kept = [...locked, ...fixedFields(spec)];
  omitLocked(fields, kept);
  const data: Record<string, unknown> = { ...fields, updatedAt: serverTimestamp() };
  if (spec.id === 'climbs') {
    if (values.type === 'training' && !locked.includes('fees')) {
      data.fees = trainingFees(spec, values, data.fees, loadedFees);
    }
    delete data.trainingIntake;
    if (!kept.some((k) => intakeKeys.includes(k))) setIntake(data, values, Boolean(docId));
    const saved = await saveClimb(docId, data, climbStart(values, data), String(values.type ?? ''), loadedFees);
    forgetPublicData();
    return saved;
  }
  const saved = docId ?? (await addDoc(collection(db, spec.id), data)).id;
  if (docId) await setDoc(doc(db, spec.id, docId), data, { merge: true });
  forgetPublicData();
  return saved;
}

export async function removeRow(spec: CollectionSpec, id: string): Promise<void> {
  assertWritable();
  const ref = doc(firebase().db, spec.id, id);
  if (spec.id === 'climbs') await deleteClimb(ref);
  else await deleteDoc(ref);
  forgetPublicData();
}
