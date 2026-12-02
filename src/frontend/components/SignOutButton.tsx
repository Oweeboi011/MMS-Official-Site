import { useState } from 'react';
import { setSignedInHint } from '../lib/signedInHint';

// Signs out from any menu; Firebase loads only on click. Back to the home page afterwards.
export default function SignOutButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const out = () => {
    setBusy(true);
    import('../services/auth').then((m) => m.signOut()).then(() => {
      setSignedInHint(false);
      window.location.assign('/');
    }, () => setBusy(false));
  };
  return <button type="button" className={className} disabled={busy} onClick={out}>{busy ? 'Signing out…' : 'Sign out'}</button>;
}
