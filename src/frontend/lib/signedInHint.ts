// "Am I signed in?" for pages that must not load Firebase (the header). Written by the auth watcher on account and
// admin pages; a hint only: the account pages re-check the real session, so a stale value costs one extra click.
const KEY = 'mms.signedIn';
const PROBE_KEY = 'mms.signedIn.storageProbe';
const EVENT = 'mms-signed-in';
let memoryValue: string | null = null;
let useMemory = false;

function stored(): string | null {
  if (useMemory) return memoryValue;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memoryValue;
  }
}

export const readSignedInHint = (): boolean => stored() !== null;
export const readAdminHint = (): boolean => stored() === 'admin'; // shows Admin in the account menu; /admin still checks the real role
export const readClimbsHint = (): boolean => stored() === 'admin' || stored() === 'contributor'; // climb admin pages
export const readOfficerHint = (): boolean => stored() === 'admin' || stored() === 'officer' || stored() === 'execom'; // Tasks and Page content
export const readExecomHint = (): boolean => stored() === 'admin' || stored() === 'execom';
export const readMemberHint = (): boolean => ['admin', 'officer', 'execom', 'member'].includes(stored() ?? ''); // Site workflow link

export function signedInHintStorageUnavailable(): boolean {
  try {
    if (localStorage.getItem(KEY) !== null) return false;
    const previous = localStorage.getItem(PROBE_KEY);
    localStorage.setItem(PROBE_KEY, '1');
    if (previous === null) localStorage.removeItem(PROBE_KEY);
    else localStorage.setItem(PROBE_KEY, previous);
    return false;
  } catch {
    return true;
  }
}

function hintValue(role?: string, officer = false, execom = false, member = false): string {
  if (role === 'admin') return 'admin';
  if (role === 'contributor' && !officer) return 'contributor';
  if (execom) return 'execom';
  if (officer) return 'officer';
  return member ? 'member' : '1';
}

export function setSignedInHint(signedIn: boolean, role?: string, officer = false, execom = false, member = false): void {
  memoryValue = signedIn ? hintValue(role, officer, execom, member) : null;
  useMemory = true;
  try {
    if (memoryValue) localStorage.setItem(KEY, memoryValue);
    else localStorage.removeItem(KEY);
    useMemory = false;
  } catch {
    // Keep the hint in memory when storage is unavailable.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeSignedInHint(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    memoryValue = event.key === null ? null : event.newValue;
    useMemory = false;
    onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}
