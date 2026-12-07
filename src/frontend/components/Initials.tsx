import type { CSSProperties } from 'react';
import { hueOf, initials } from '../lib/personBadge';

// Initials on a colour picked from the id, the same everywhere; Avatar adds the shared photo.
export default function Initials({ id, name, size }: { id: string; name: string; size?: 'large' }) {
  return <span className={size ? 'board-avatar is-large' : 'board-avatar'} style={{ '--hue': hueOf(id || name) } as CSSProperties} aria-hidden="true">{initials(name)}</span>;
}
