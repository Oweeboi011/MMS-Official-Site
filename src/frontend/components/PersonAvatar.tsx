import { useEffect, useState } from 'react';
import { photoUrlOf } from '../services/profilePhoto';
import Avatar from './Avatar';

// An account's private profile photo (officers and admins may see it), initials until it loads or when there is none.
export default function PersonAvatar({ uid, name, size }: { uid: string; name: string; size?: number }) {
  const [photo, setPhoto] = useState({ uid: '', url: '' });
  useEffect(() => {
    let live = true;
    if (uid) void photoUrlOf(uid).then((url) => { if (live) setPhoto({ uid, url }); });
    return () => { live = false; };
  }, [uid]);
  return <Avatar id={uid} name={name} src={photo.uid === uid ? photo.url : ''} size={size} />;
}
