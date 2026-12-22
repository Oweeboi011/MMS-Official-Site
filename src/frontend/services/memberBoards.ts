// memberBoards/current (rules: signed-in read, admins write): climb leaderboards members can see.
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { toBoardsDoc, type BoardsByPeriod, type BoardsDoc } from '../data/memberLeaderboard';
import { firebase } from './firebase';
import { writesEnabled } from './firebaseEnv';

const ref = () => doc(firebase().db, 'memberBoards', 'current');

export async function loadBoards(): Promise<BoardsDoc | null> {
  const snap = await getDoc(ref());
  return snap.exists() ? toBoardsDoc(snap.data()) : null;
}

// Called by the admin Members page after it loads everyone; skipped on read-only previews.
export async function publishBoards(periods: BoardsByPeriod): Promise<void> {
  if (!writesEnabled) return;
  await setDoc(ref(), { periods, updatedAt: serverTimestamp() });
}
