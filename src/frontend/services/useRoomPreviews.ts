import { useCallback, useEffect, useState } from 'react';
import type { Message, Room } from '../data/chat';
import { loadLatest } from './chat';

const KEY = 'mms-chat-read';
const PREVIEW_MS = 30_000;

// When each room was last opened on this device (no server write per read).
function readMarks(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function saveMarks(marks: Record<string, number>) {
  try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch { /* private window: unread marks just reset */ }
}

export interface RoomPreviews { last: Record<string, Message | undefined>; unread: (roomId: string, myUid: string) => boolean; markRead: (roomId: string, newest?: Message) => void }

// Each room's newest message, every 30 s while visible: one read per room.
export function useRoomPreviews(rooms: readonly Room[], everyMs = PREVIEW_MS): RoomPreviews {
  const [last, setLast] = useState<Record<string, Message | undefined>>({});
  const [marks, setMarks] = useState(readMarks);
  const ids = rooms.map((r) => r.id).join('|');

  useEffect(() => {
    if (!ids) return undefined;
    let live = true;
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      void Promise.all(ids.split('|').map((id) => loadLatest(id, 1).then((m) => [id, m[0]] as const, () => [id, undefined] as const)))
        .then((pairs) => { if (live) setLast(Object.fromEntries(pairs)); });
    };
    load();
    const timer = setInterval(load, everyMs);
    return () => { live = false; clearInterval(timer); };
  }, [ids, everyMs]);

  const unread = useCallback((roomId: string, myUid: string) => {
    const m = last[roomId];
    return Boolean(m && m.uid !== myUid && m.at > (marks[roomId] ?? 0));
  }, [last, marks]);

  // The open chat passes its newest message, so the list shows it now instead of at the next poll.
  const markRead = useCallback((roomId: string, newest?: Message) => {
    if (newest) setLast((prev) => ({ ...prev, [roomId]: newest }));
    setMarks((prev) => {
      const next = { ...prev, [roomId]: Date.now() };
      saveMarks(next);
      return next;
    });
  }, []);

  return { last, unread, markRead };
}
