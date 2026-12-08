import { Suspense, lazy } from 'react';
import { imageSrc } from '../lib/asset';
import Initials from './Initials';

const Avatar = lazy(() => import('./Avatar')); // photo lookup only for people linked to an account

// A people card's face: its public photo; else, for a linked account, their member photo (signed-in viewers); else initials.
export default function PersonFace({ photo, uid, name }: { photo?: string; uid?: string; name: string }) {
  if (photo) return <img className="officer-photo" src={imageSrc(photo)} alt="" loading="lazy" />;
  const badge = <Initials id={uid ?? ''} name={name} size="large" />;
  return uid ? <Suspense fallback={badge}><Avatar uid={uid} name={name} size="large" /></Suspense> : badge;
}
