import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { forgetGearHolder } from "./gearPrivacy.js";

const prefixes = ["payment-proofs", "registration-form-uploads", "medical-cert-uploads", "permit-uploads", "waiver-doc-uploads"];
const lockRef = (db, uid) => db.doc(`profileCorrections/${uid}`);

function checked(snap, operationId, stage) {
  if (!snap.exists || snap.get("operationId") !== operationId || snap.get("stage") !== stage) {
    throw new HttpsError("failed-precondition", "This account operation changed; ask an admin to reconcile it.");
  }
  return snap.data();
}

export async function beginAccountDeletion(db, uid, actorUid, operationId) {
  await db.runTransaction(async (tx) => {
    const lock = lockRef(db, uid);
    if ((await tx.get(lock)).exists) throw new HttpsError("failed-precondition", "An account operation is in progress or needs reconciliation.");
    tx.create(lock, { operationId, actorUid, stage: "deletion-starting", createdAt: FieldValue.serverTimestamp() });
  });
}

export async function prepareAccountDeletion(db, uid, operationId, creationTime) {
  await db.runTransaction(async (tx) => {
    const lock = lockRef(db, uid);
    checked(await tx.get(lock), operationId, "deletion-starting");
    tx.update(lock, { stage: "deletion-prepared", creationTime, updatedAt: FieldValue.serverTimestamp() });
  });
}

async function releaseDeletion(db, uid, operationId, stage) {
  await db.runTransaction(async (tx) => {
    const lock = lockRef(db, uid);
    checked(await tx.get(lock), operationId, stage);
    tx.delete(lock);
  });
}

async function purgeAccount(db, uid) {
  const regs = await db.collection("registrations").where("userId", "==", uid).get();
  await Promise.all(regs.docs.map((d) => d.ref.update({
    medicalConditions: FieldValue.delete(), emergencyContact: FieldValue.delete(), dateOfBirth: FieldValue.delete(),
    address: FieldValue.delete(), mobile: FieldValue.delete(), accountDeletedAt: FieldValue.serverTimestamp(),
  })));
  await db.doc(`memberDetails/${uid}`).delete();
  await db.doc(`groupMembers/${uid}`).delete();
  const owned = await db.collection("tasks").where("ownerUid", "==", uid).get();
  await Promise.all(owned.docs.map((d) => d.ref.update({ ownerUid: "", ownerName: "" })));
  await forgetGearHolder(db, uid);
  const notifs = await db.collection("notifications").where("userId", "==", uid).get();
  await Promise.all(notifs.docs.map((d) => d.ref.delete()));
  const { getStorage } = await import("firebase-admin/storage");
  const bucket = getStorage().bucket();
  await Promise.all([`profile-photos/${uid}/`, `member-photos/${uid}/`].map((prefix) => bucket.deleteFiles({ prefix })));
  const climbIds = [...new Set(regs.docs.map((d) => d.data().climbId).filter(Boolean))];
  await Promise.all(climbIds.flatMap((id) => prefixes.map((prefix) => bucket.deleteFiles({ prefix: `${prefix}/${id}/${uid}/` }))));
}

export async function finishAccountDeletion(db, uid, operationId, purge = purgeAccount, recovered = false) {
  checked(await lockRef(db, uid).get(), operationId, "deletion-prepared");
  await db.doc(`users/${uid}`).delete();
  await purge(db, uid);
  await db.runTransaction(async (tx) => {
    const lock = lockRef(db, uid);
    const data = checked(await tx.get(lock), operationId, "deletion-prepared");
    tx.create(db.doc(`auditLog/account-deletion-${operationId}`), {
      actorUid: data.actorUid, action: recovered ? "account deletion reconciled" : "account deleted",
      targetType: "user", targetId: uid, createdAt: FieldValue.serverTimestamp(),
    });
    tx.delete(lock);
  });
}

export async function authAccount(auth, uid) {
  try {
    return await auth.getUser(uid);
  } catch (err) {
    if (err.code === "auth/user-not-found") return null;
    throw err;
  }
}

function validateDeletionJournal(data) {
  if (typeof data.operationId !== "string" || !data.operationId || typeof data.actorUid !== "string" || !data.actorUid) {
    throw new HttpsError("failed-precondition", "This account operation is malformed and needs manual review.");
  }
  if (!["deletion-starting", "deletion-prepared"].includes(data.stage) ||
      (data.stage === "deletion-prepared" && data.creationTime !== null && typeof data.creationTime !== "string")) {
    throw new HttpsError("failed-precondition", "This account operation is malformed and needs manual review.");
  }
}

export async function recoverAccountDeletion(db, auth, uid, purge = purgeAccount, confirmOriginal = false) {
  const snap = await lockRef(db, uid).get();
  if (!snap.exists) throw new HttpsError("not-found", "There is no pending account operation.");
  const data = snap.data();
  validateDeletionJournal(data);
  if (data.stage === "deletion-starting") {
    await releaseDeletion(db, uid, data.operationId, data.stage);
    return "unchanged";
  }
  const current = await authAccount(auth, uid);
  if (current) {
    if (!data.creationTime || current.metadata.creationTime !== data.creationTime) {
      throw new HttpsError("failed-precondition", "The sign-in account changed independently; review it before resolving deletion.");
    }
    if (!confirmOriginal) {
      throw new HttpsError("failed-precondition", "Verify the original account independently before allowing a deletion retry.");
    }
    await releaseDeletion(db, uid, data.operationId, data.stage);
    return "unchanged";
  }
  await finishAccountDeletion(db, uid, data.operationId, purge, true);
  return "completed";
}
