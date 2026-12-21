// A page file from an older deploy is gone (new release while the tab stayed open). Browser wordings differ.
const STALE = [/dynamically imported module/i, /Importing a module script failed/i, /not a valid JavaScript MIME type/i, /Importing binding name/i];
const KEY = 'mms.staleReloadAt';
const WINDOW_MS = 60_000;

export const isStaleChunk = (message: string) => STALE.some((re) => re.test(message));

// One automatic reload a minute at most, so a truly broken page can't loop.
export function reloadOnce(store: Pick<Storage, 'getItem' | 'setItem'>, now = Date.now()): boolean {
  if (now - Number(store.getItem(KEY) || 0) < WINDOW_MS) return false;
  store.setItem(KEY, String(now));
  return true;
}
