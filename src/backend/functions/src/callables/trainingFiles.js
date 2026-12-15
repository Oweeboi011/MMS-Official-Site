// TCom opens a trainee's receipt or document on a Training record (ADR 0020). storage.rules can't see a climb's
// type (named database), so this checks it server-side, logs the access and returns the file's bytes.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { db } from "../shared/admin.js";

const PRIVATE = /^(payment-proofs|registration-form-uploads|medical-cert-uploads|permit-uploads|waiver-doc-uploads)\/([^/]+)\/[^/]+\/[^/]+$/;
export const MAX_BYTES = 7 * 1024 * 1024; // base64 must fit the 10 MB callable response

export function trainingFileClimb(path) {
  const m = typeof path === "string" && !path.includes("..") ? PRIVATE.exec(path) : null;
  return m ? m[2] : null;
}

// TCom caller and a Training record, else an HttpsError. Returns the climb doc.
async function trainingClimbFor(uid, path) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in again.");
  const climbId = trainingFileClimb(path);
  if (!climbId) throw new HttpsError("invalid-argument", "Not a trainee upload.");
  const [user, climb] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`climbs/${climbId}`).get()]);
  if (!(user.data()?.groups ?? []).includes("tcom")) throw new HttpsError("permission-denied", "TCom only.");
  if (climb.data()?.type !== "training") throw new HttpsError("permission-denied", "Only files on Training records.");
  return climb;
}

async function readSmallFile(path) {
  const file = getStorage().bucket(`${process.env.GCLOUD_PROJECT}.firebasestorage.app`).file(path);
  const [meta] = await file.getMetadata().catch(() => [null]);
  if (!meta) throw new HttpsError("not-found", "The file is no longer there.");
  if (Number(meta.size) > MAX_BYTES) throw new HttpsError("failed-precondition", "File over 7 MB: ask an admin to open it.");
  const [bytes] = await file.download();
  return { meta, bytes };
}

export const openTrainingFile = onCall(async (request) => {
  const uid = request.auth?.uid;
  const path = request.data?.path;
  const climb = await trainingClimbFor(uid, path);
  const climbId = climb.id;
  const { meta, bytes } = await readSmallFile(path);
  await db.collection("auditLog").add({
    actorUid: uid, actorName: request.auth.token.email ?? "TCom", action: "trainee file opened", targetType: "climb", targetId: climbId,
    targetLabel: String(climb.data()?.title ?? "").slice(0, 200), details: path.split("/")[0], createdAt: FieldValue.serverTimestamp(),
  });
  return { contentType: meta.contentType || "application/octet-stream", data: bytes.toString("base64") };
});
