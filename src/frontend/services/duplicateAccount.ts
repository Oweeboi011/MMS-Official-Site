// One email per person (owner 2026-12-22): asks the server whether another account carries my name.
import { getFunctions, httpsCallable } from 'firebase/functions';
import { firebase } from './firebase';

import type { Match as DuplicateMatch } from '../data/duplicateNotice';

export async function findDuplicateAccounts(): Promise<DuplicateMatch[]> {
  const fn = httpsCallable<object, { matches?: DuplicateMatch[] }>(getFunctions(firebase().app, 'asia-southeast1'), 'checkDuplicateAccount');
  return (await fn({})).data.matches ?? [];
}
