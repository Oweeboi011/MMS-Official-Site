// When this browser last saw a release note (0 = never). Kept tiny: the header reads it on every page.
export const SEEN_KEY = 'mms.seenReleaseNote';

export function lastSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}
