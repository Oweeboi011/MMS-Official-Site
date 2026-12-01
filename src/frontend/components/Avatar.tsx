import type { CSSProperties } from 'react';
import { hueOf, initials } from '../data/taskBoard';

// Initials on a colour picked from the person's id, so each person keeps one colour everywhere.
export default function Avatar({ uid, name, size }: { uid: string; name: string; size?: 'large' }) {
  return <span className={size ? 'board-avatar is-large' : 'board-avatar'} style={{ '--hue': hueOf(uid || name) } as CSSProperties} aria-hidden="true">{initials(name)}</span>;
}
