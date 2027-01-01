import type { MyGear } from '../data/gear';
import { firebase } from './firebase';

// Through a function: gear records name every holder, so the rules let only officers read them.
export async function loadMyGear(): Promise<MyGear[]> {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  return (await httpsCallable<void, { gear: MyGear[] }>(getFunctions(firebase().app, 'asia-southeast1'), 'listMyGear')()).data.gear;
}
