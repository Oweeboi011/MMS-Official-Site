// Public reads that failed with no snapshot to fall back on (#456). A read that later succeeds clears itself; a new
// page clears the rest (its own reads report again). "Try again" re-runs every useLoaded in place, no page reload.
const failed = new Set<string>();
let attempt = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribeReads(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const readFailures = () => failed.size;
export const readAttempt = () => attempt;

export function noteRead(id: string, ok: boolean) {
  if (ok === !failed.has(id)) return;
  if (ok) failed.delete(id); else failed.add(id);
  emit();
}

export function clearReadFailures() {
  if (!failed.size) return;
  failed.clear();
  emit();
}

export function retryReads() {
  failed.clear();
  attempt += 1;
  emit();
}
