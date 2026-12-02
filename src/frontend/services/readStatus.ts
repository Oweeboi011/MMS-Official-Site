// Public reads that failed with no snapshot to fall back on (#456). The notice clears once each failed read later
// succeeds (the next page retries it); "Try again" reloads the page, so every read on it runs afresh.
const failed = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribeReads(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const readFailures = () => failed.size;

export function noteRead(id: string, ok: boolean) {
  if (ok === !failed.has(id)) return;
  if (ok) failed.delete(id); else failed.add(id);
  emit();
}

export const retryReads = () => window.location.reload();
