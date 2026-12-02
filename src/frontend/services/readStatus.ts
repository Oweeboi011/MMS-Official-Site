// Public reads that failed with no snapshot to fall back on (#456): pages show "Try again", which bumps the
// attempt so every useLoaded runs its loader again (cached reads answer from memory; only failed ones refetch).
let failures = 0;
let attempt = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribeReads(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const readFailures = () => failures;
export const readAttempt = () => attempt;

export function noteReadFailed() {
  failures += 1;
  emit();
}

export function retryReads() {
  failures = 0;
  attempt += 1;
  emit();
}
