import { useEffect, useState } from 'react';
import { myPublicPhoto, setPublicPhoto } from '../services/profilePhoto';

// Ticking it is the member's consent to show their photo on public cards an admin linked to their account.
export default function PublicPhotoToggle({ uid }: { uid: string }) {
  const [on, setOn] = useState<boolean | null>(null); // null: loading, so an early click isn't undone
  const [message, setMessage] = useState('');
  useEffect(() => { myPublicPhoto(uid).then(setOn, () => setOn(false)); }, [uid]);
  const toggle = (next: boolean) => {
    setOn(next);
    setMessage('');
    setPublicPhoto(uid, next).then(
      () => setMessage(next ? 'Saved. Your photo shows on your public cards within a minute.' : 'Saved. Your photo is off the public pages.'),
      (e: Error) => { setOn(!next); setMessage(`Not saved: ${e.message}`); },
    );
  };
  return (
    <div className="editor-field editor-bool">
      <label><input type="checkbox" checked={on === true} disabled={on === null} onChange={(e) => toggle(e.target.checked)} /> Show my photo on public pages where I&apos;m listed</label>
      <small>For example your Leadership card. Anyone visiting the site will see it. Members already see your photo inside the site.</small>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
