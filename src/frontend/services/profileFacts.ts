import { firebase } from './firebase';

export interface ProfileFacts { groups: string[]; batch: number | null }

// Committees and batch from the getProfileFacts function (signed-in visitors only; nothing private).
export async function loadProfileFacts(uid: string): Promise<ProfileFacts> {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const res = await httpsCallable<{ uid: string }, ProfileFacts>(getFunctions(firebase().app, 'asia-southeast1'), 'getProfileFacts')({ uid });
  return res.data;
}
