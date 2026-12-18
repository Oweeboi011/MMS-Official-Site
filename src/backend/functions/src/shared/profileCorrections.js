import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

function checked(snap, operationId) {
  if (!snap.exists || snap.get("operationId") !== operationId) {
    throw new HttpsError("failed-precondition", "This profile correction changed; ask an admin to reconcile it.");
  }
  return snap.data();
}

export async function beginProfileCorrection(db, uid, changes, actorUid, operationId) {
  const lock = db.doc(`profileCorrections/${uid}`);
  const user = db.doc(`users/${uid}`);
  await db.runTransaction(async (tx) => {
    const [existing, account] = await Promise.all([tx.get(lock), tx.get(user)]);
    if (existing.exists) throw new HttpsError("failed-precondition", "A profile correction is in progress or needs reconciliation.");
    if (!account.exists) throw new HttpsError("failed-precondition", "Account records are missing; restore them before correcting the sign-in profile.");
    tx.create(lock, { operationId, changes, actorUid, stage: "starting", createdAt: FieldValue.serverTimestamp() });
  });
}

export async function prepareProfileCorrection(db, uid, operationId, before) {
  const lock = db.doc(`profileCorrections/${uid}`);
  await db.runTransaction(async (tx) => {
    const data = checked(await tx.get(lock), operationId);
    if (data.stage !== "starting") throw new HttpsError("failed-precondition", "This profile correction needs reconciliation.");
    tx.update(lock, { before, stage: "prepared", updatedAt: FieldValue.serverTimestamp() });
  });
}

export async function discardProfileCorrection(db, uid, operationId) {
  const lock = db.doc(`profileCorrections/${uid}`);
  await db.runTransaction(async (tx) => {
    checked(await tx.get(lock), operationId);
    tx.delete(lock);
  });
}

export async function finishProfileCorrection(db, uid, operationId, recovered = false) {
  const lock = db.doc(`profileCorrections/${uid}`);
  const group = db.doc(`groupMembers/${uid}`);
  await db.runTransaction(async (tx) => {
    const data = checked(await tx.get(lock), operationId);
    if (data.stage !== "prepared") throw new HttpsError("failed-precondition", "This profile correction is not ready to complete.");
    const changes = data.changes;
    const member = changes.displayName ? await tx.get(group) : null;
    tx.update(db.doc(`users/${uid}`), { updatedAt: FieldValue.serverTimestamp(), ...changes, ...(changes.displayName && { name: changes.displayName }) });
    if (changes.displayName) {
      tx.set(db.doc(`memberDetails/${uid}`), { fullName: changes.displayName, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      if (member.exists) tx.update(group, { name: changes.displayName, updatedAt: FieldValue.serverTimestamp() });
    }
    tx.create(db.doc(`auditLog/profile-correction-${operationId}`), {
      actorUid: data.actorUid,
      action: recovered ? "profile correction reconciled" : "profile corrected",
      targetType: "user",
      targetId: uid,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.delete(lock);
  });
}

function validateRecoveryJournal(data) {
  const keys = Object.keys(data.changes ?? {});
  if (typeof data.operationId !== "string" || !data.operationId || typeof data.actorUid !== "string" || !data.actorUid ||
      keys.length === 0 || keys.some((key) => !["email", "displayName"].includes(key) || typeof data.changes[key] !== "string")) {
    throw new HttpsError("failed-precondition", "This profile correction is malformed and needs manual review.");
  }
  if (data.stage === "prepared" && (!data.before || keys.some((key) => data.before[key] !== null && typeof data.before[key] !== "string"))) {
    throw new HttpsError("failed-precondition", "This profile correction is malformed and needs manual review.");
  }
}

export async function recoverProfileCorrection(db, auth, uid) {
  const snap = await db.doc(`profileCorrections/${uid}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "There is no pending profile correction.");
  const data = snap.data();
  validateRecoveryJournal(data);
  if (data.stage === "starting") {
    await discardProfileCorrection(db, uid, data.operationId);
    return "unchanged";
  }
  if (data.stage !== "prepared") throw new HttpsError("failed-precondition", "This profile correction needs manual review.");
  const current = await auth.getUser(uid);
  const matches = (values) => Object.keys(data.changes).every((key) => (current[key] ?? null) === values[key]);
  if (matches(data.changes)) {
    await finishProfileCorrection(db, uid, data.operationId, true);
    return "completed";
  }
  if (matches(data.before)) {
    await discardProfileCorrection(db, uid, data.operationId);
    return "unchanged";
  }
  throw new HttpsError("failed-precondition", "The sign-in profile changed independently; review it before resolving this correction.");
}
