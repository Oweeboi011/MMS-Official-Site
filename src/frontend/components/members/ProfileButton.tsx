import { lazy, Suspense, useState } from 'react';
import type { ProfileContext } from './PublicProfile';

const PublicProfile = lazy(() => import('./PublicProfile'));

// A person's name that opens their public profile; the profile code loads only on click.
export default function ProfileButton({ uid, name, here }: { uid: string; name: string; here?: ProfileContext }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link-button profile-name-link" aria-haspopup="dialog" onClick={() => setOpen(true)}><strong>{name}</strong></button>
      {open && <Suspense fallback={null}><PublicProfile uid={uid} name={name} here={here} onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
}
