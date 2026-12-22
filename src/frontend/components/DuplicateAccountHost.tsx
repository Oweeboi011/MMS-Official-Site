import { Suspense, lazy, useSyncExternalStore } from 'react';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';

const DuplicateAccountNotice = lazy(() => import('./DuplicateAccountNotice'));

// Loads the duplicate-account check only for signed-in visitors, so visitors pay nothing.
export default function DuplicateAccountHost() {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  if (!signedIn) return null;
  return <Suspense fallback={null}><DuplicateAccountNotice /></Suspense>;
}
