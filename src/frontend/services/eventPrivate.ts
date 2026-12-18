// eventPrivate/{eventId} over the SDK: rules let the session's trainees and calendar editors read, editors write.
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { toEventPrivate, type PrivateDetails } from '../data/climbPrivate';
import { logAudit } from './auditLog';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

const ref = (eventId: string) => doc(firebase().db, 'eventPrivate', eventId);

// null = not on the session's trainee list (permission denied).
export async function loadEventPrivate(eventId: string): Promise<PrivateDetails | null> {
  try {
    return toEventPrivate((await getDoc(ref(eventId))).data() ?? {});
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied') return null;
    throw e;
  }
}

export const loadEventPrivateRaw = async (eventId: string): Promise<Record<string, unknown>> => (await getDoc(ref(eventId))).data() ?? {};

export async function saveEventPrivate(eventId: string, data: { meetings: unknown; resources: unknown }): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(ref(eventId), { ...data, updatedAt: serverTimestamp() });
  await logAudit({ action: 'training meetings / materials saved', targetType: 'content', targetId: eventId });
}
