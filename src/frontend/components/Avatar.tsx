import { useEffect, useState, type CSSProperties } from 'react';
import { hueOf, initials } from '../data/taskBoard';
import { readSignedInHint } from '../lib/signedInHint';

// The person's shared photo, loaded only for signed-in viewers (the rules need an account).
function usePhoto(uid: string, on: boolean): string {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!on || !uid || !readSignedInHint()) return undefined;
    let live = true;
    import('../services/memberPhotos').then((m) => m.memberPhotoUrl(uid)).then((u) => { if (live) setUrl(u); }, () => undefined);
    return () => { live = false; };
  }, [uid, on]);
  return url;
}

// A person's photo when they shared one; otherwise initials on a colour picked from their id, the same everywhere.
// `photo`: false for things that aren't people (a chat room).
export default function Avatar({ uid, name, size, photo = true }: { uid: string; name: string; size?: 'large'; photo?: boolean }) {
  const url = usePhoto(uid, photo);
  const cls = size ? 'board-avatar is-large' : 'board-avatar';
  if (url) return <img className={`${cls} has-photo`} src={url} alt="" aria-hidden="true" />;
  return <span className={cls} style={{ '--hue': hueOf(uid || name) } as CSSProperties} aria-hidden="true">{initials(name)}</span>;
}
