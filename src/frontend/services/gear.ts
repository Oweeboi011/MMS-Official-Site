import { Timestamp, collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore/lite';
import { gearSpec } from '../data/gear';
import { planGearImport, type GearPlan } from '../data/gearImport';
import { fromForm } from '../data/siteSchemas';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { listRows } from './siteData';

export const checkGearFile = async (text: string): Promise<GearPlan> =>
  planGearImport(text, (await listRows(gearSpec)).map((r) => String(r.data.name ?? '')));

// Checked again against the live list, then saved all together or not at all: a second try never doubles an item.
export async function importGear(text: string): Promise<GearPlan> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const plan = await checkGearFile(text);
  if (plan.problems.length) throw new Error(plan.problems[0]);
  const { db } = firebase();
  const batch = writeBatch(db);
  for (const values of plan.add) batch.set(doc(collection(db, gearSpec.id)), { ...fromForm(gearSpec, values, Timestamp.fromDate), updatedAt: serverTimestamp() });
  await batch.commit();
  return plan;
}
