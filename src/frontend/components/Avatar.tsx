import { useEffect, useState, useSyncExternalStore } from 'react';
import Initials from './Initials';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';

// The person's shared photo, loaded only for signed-in viewers (the rules need an account).
function usePhoto(uid: string, on: boolean): string {
  const [found, setFound] = useState({ uid: '', url: '' });
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  useEffect(() => {
    if (!on || !uid || !signedIn) return undefined;
    let live = true;
    import('../services/memberPhotos').then((m) => m.memberPhotoUrl(uid)).then((u) => { if (live) setFound({ uid, url: u }); }, () => undefined);
    return () => { live = false; };
  }, [uid, on, signedIn]);
  return on && signedIn && found.uid === uid ? found.url : ''; // a reused avatar never shows the previous person's photo
}

// A person's photo when they shared one; otherwise initials on a colour picked from their id, the same everywhere.
// `photo`: false for things that aren't people (a chat room).
export default function Avatar({ uid, name, size, photo = true }: { uid: string; name: string; size?: 'large'; photo?: boolean }) {
  const url = usePhoto(uid, photo);
  const [broken, setBroken] = useState('');
  if (url && url !== broken) return <img className={size ? 'board-avatar is-large has-photo' : 'board-avatar has-photo'} src={url} alt="" aria-hidden="true" onError={() => setBroken(url)} />;
  return <Initials id={uid} name={name} size={size} />;
}
