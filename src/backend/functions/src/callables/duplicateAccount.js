import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "../shared/admin.js";

// Name words in any order, accents and punctuation ignored (same rule as the admin duplicate check).
export function nameKey(name) {
  return String(name ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ").split(" ").filter(Boolean).sort().join(" ");
}

const isPlaceholderEmail = (email) => !email || /@(metropolitanms\.invalid|example\.com)$/i.test(email);

// "pards700@gmail.com" → "p•••••0@gmail.com": enough to recognise your own address, not to learn someone else's.
export function maskEmail(email) {
  const [user = "", domain = ""] = String(email).split("@");
  if (!domain) return "";
  const hidden = user.length <= 2 ? "•".repeat(user.length) : `${user[0]}${"•".repeat(Math.min(user.length - 2, 5))}${user.at(-1)}`;
  return `${hidden}@${domain}`;
}

// ── Callable: does another account carry my name? (owner 2026-12-22: one email per person) ──
// Answers only for the caller's own name and returns masked emails, never uids or other details.
export const checkDuplicateAccount = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const me = (await db.doc(`users/${uid}`).get()).data() ?? {};
  const key = nameKey(me.name || me.displayName || request.auth.token?.name);
  if (!key.includes(" ")) return { matches: [] }; // one-word names are too common to compare
  const myEmail = String(me.email || request.auth.token?.email || "").toLowerCase();
  const snap = await db.collection("users").select("name", "displayName", "email").get();
  const matches = snap.docs
    .filter((d) => d.id !== uid && nameKey(d.get("name") || d.get("displayName")) === key)
    .filter((d) => String(d.get("email") ?? "").toLowerCase() !== myEmail)
    .map((d) => (isPlaceholderEmail(d.get("email")) ? { roster: true } : { email: maskEmail(d.get("email")) }));
  return { matches: matches.slice(0, 3) };
});
