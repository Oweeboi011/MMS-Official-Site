import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "../shared/admin.js";

const MAX_GEAR = 500;
const text = (value) => typeof value === "string" ? value.trim() : "";

// Kept 5 minutes per instance: each Profile visit must not read every gear record.
const KEEP_MS = 5 * 60 * 1000;
let kept = { at: 0, docs: null };
async function allGear() {
  if (kept.docs && Date.now() - kept.at < KEEP_MS) return kept.docs;
  const { docs } = await db.collection("gear").orderBy("name").select("name", "holders").limit(MAX_GEAR + 1).get();
  if (docs.length > MAX_GEAR) throw new HttpsError("resource-exhausted", "Too much gear to check.");
  kept = { at: Date.now(), docs };
  return docs;
}

// The caller's own rows only: never other holders, and not officers' notes.
export const listMyGear = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "You must be signed in.");
  const gear = (await allGear()).flatMap((doc) => {
    const holders = Array.isArray(doc.get("holders")) ? doc.get("holders") : [];
    return holders.filter((h) => h?.uid === uid && Number(h.qty) > 0)
      .map((h) => ({ gear: text(doc.get("name")), qty: Number(h.qty), due: text(h.due) }));
  });
  return { gear };
});
