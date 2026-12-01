import { useEffect, useState } from 'react';
import { parseStoredView, type StoredView, type TaskMode } from '../../data/taskExtras';

function readStored(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; } // blocked storage: start from the default view
}

// Remembers the view, grouping and filters for this person on this device, per page (the admin board opens on Board, the account page on Table).
export function useStoredView(uid: string, scope: string, firstMode: TaskMode) {
  const key = scope === 'account' ? `mms.tasks.view.${uid}` : `mms.tasks.view.${scope}.${uid}`;
  const [state, setState] = useState<StoredView>(() => parseStoredView(readStored(key), firstMode));
  useEffect(() => {
    try { window.localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage full or blocked: the view just is not remembered */ }
  }, [key, state]);
  return [state, setState] as const;
}
