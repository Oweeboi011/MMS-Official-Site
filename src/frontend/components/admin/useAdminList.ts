import { useCallback, useEffect, useRef, useState } from 'react';

// Loads a list, and runs officer actions one at a time, reloading after each.
export function useAdminList<T>(load: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const reload = useCallback(() => load().then(setRows, (e: Error) => setMessage(`Couldn’t load: ${e.message}`)), [load]);
  useEffect(() => { void reload(); }, [reload]);
  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    try {
      await action();
      setMessage('Saved.');
      await reload();
      return true;
    } catch (e) {
      await reload(); // a batch may have saved part-way: show what did
      setMessage(`Not saved: ${(e as Error).message}`); // after the reload, so its error can't hide this one
      return false;
    } finally {
      setBusy(false);
    }
  }, [reload]);
  // Shows the change at once and doesn't lock the list; reloads when the last pending save ends (which also undoes a failed one).
  const pending = useRef(0);
  const quick = useCallback(async (apply: (rows: T[]) => T[], action: () => Promise<void>): Promise<void> => {
    pending.current += 1;
    setRows((r) => r && apply(r));
    try {
      await action();
      setMessage('Saved.');
    } catch (e) {
      setMessage(`Not saved: ${(e as Error).message}`);
    } finally {
      pending.current -= 1;
      if (pending.current === 0) await reload();
    }
  }, [reload]);
  // The minute timer skips while saves are pending, so it can't overwrite an optimistic row with stale data.
  const refresh = useCallback(() => (pending.current > 0 ? Promise.resolve() : reload()), [reload]);
  return { rows, message, busy, run, reload, refresh, quick };
}
