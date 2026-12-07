import type { CSSProperties } from 'react';
import { hueOf, initials } from '../lib/avatar';

// Round thumbnail: the photo when there is one, else initials on a steady colour per person. Decorative: the name is beside it.
export default function Avatar({ name, id = '', src = '', size = 24 }: { name: string; id?: string; src?: string; size?: number }) {
  if (src) return <img className="avatar-thumb" src={src} alt="" width={size} height={size} loading="lazy" />;
  const style = { '--hue': hueOf(id || name), width: size, height: size, fontSize: Math.round(size * 0.4) } as CSSProperties;
  return <span className="avatar-thumb" style={style} aria-hidden="true">{initials(name)}</span>;
}
