// A Firebase Storage link with `token=` opens without signing in, skipping storage.rules (security review
// 2026-12-15). Private files keep only the path; the app fetches them signed in (services/privateFiles).
export const privateFileUrl = (bucket: string, path: string) =>
  `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`;

export function storagePathOf(url: string): string {
  const m = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[^/]+\/o\/([^?#]+)/.exec(url);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch { return ''; }
}
