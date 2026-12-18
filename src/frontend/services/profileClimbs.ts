import { firebase } from './firebase';

export interface ProfileClimb {
  id: string;
  title: string;
  start: number;
  end: number;
  dates: string;
  kind: string;
  joined: boolean;
  roles: string[];
}

export async function loadProfileClimbs(uid: string): Promise<ProfileClimb[]> {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const result = await httpsCallable<{ uid: string }, { climbs: ProfileClimb[] }>(getFunctions(firebase().app, 'asia-southeast1'), 'getProfileClimbs')({ uid });
  return result.data.climbs;
}
