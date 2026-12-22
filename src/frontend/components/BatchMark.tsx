import type { CSSProperties } from 'react';
import { hueOf } from '../lib/personBadge';

// A batch's badge on team boards: ’26 for Batch 2026 (initials would read "B2" for every batch).
export default function BatchMark({ id, name }: { id: string; name: string }) {
  return <span className="board-avatar" style={{ '--hue': hueOf(id) } as CSSProperties} aria-hidden="true">’{name.slice(-2)}</span>;
}
