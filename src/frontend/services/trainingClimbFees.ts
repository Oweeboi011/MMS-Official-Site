import { doc, getDoc } from 'firebase/firestore/lite';
import { feeItemsFromDoc } from '../data/feeModel';
import { firebase } from './firebase';

export const trainingClimbFeesRef = (id: string) => doc(firebase().db, 'trainingClimbFees', id);

async function readTrainingFees(id: string, legacy: () => unknown) {
  const schedule = await getDoc(trainingClimbFeesRef(id));
  const fees = schedule.exists() ? schedule.data().fees : await legacy();
  if (!Array.isArray(fees)) throw new Error('This Training fee schedule is missing or invalid. Ask an admin to review it.');
  return fees;
}

export async function withTrainingClimbFees(id: string, climb: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (climb.type !== 'training') return climb;
  return { ...climb, fees: await readTrainingFees(id, () => climb.fees) };
}

// Overviews (dashboard, insights): one Training with no schedule counts as no fees, not a broken page.
export async function withTrainingClimbFeesOrNone(id: string, climb: Record<string, unknown>): Promise<Record<string, unknown>> {
  return withTrainingClimbFees(id, climb).catch(() => ({ ...climb, fees: [] }));
}

export async function loadTrainingFeeItems(id: string) {
  const fees = await readTrainingFees(id, async () => (await getDoc(doc(firebase().db, 'climbs', id))).data()?.fees);
  return feeItemsFromDoc(fees);
}
