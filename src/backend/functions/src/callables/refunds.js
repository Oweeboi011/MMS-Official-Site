import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { db } from "../shared/admin.js";
import { refundPatch } from "../refunds.js";

const validRequestId = (id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id);

function inputOf(data) {
  if (!data || typeof data.registrationId !== "string" ||
      !data.registrationId || data.registrationId.includes("/") ||
      data.registrationId.length > 128) {
    throw new HttpsError("invalid-argument", "A valid registration is required.");
  }
  if (!validRequestId(data.requestId)) {
    throw new HttpsError("invalid-argument", "A valid refund request ID is required.");
  }
  if (typeof data.amount !== "number" || !Number.isFinite(data.amount)) {
    throw new HttpsError("invalid-argument", "Enter a valid refund amount.");
  }
  const note = data.note ?? "";
  if (typeof note !== "string" || note.length > 500) {
    throw new HttpsError("invalid-argument", "Refund note must be 500 characters or fewer.");
  }
  return { registrationId: data.registrationId, requestId: data.requestId, amount: data.amount, note: note.trim() };
}

function canManageRefund(user, climb) {
  return user.role === "admin" || user.role === "contributor" ||
    (climb.type === "training" && (user.groups ?? []).includes("tcom"));
}

function refundTargetLabel(registration, climb, climbId) {
  const participant = typeof registration.name === "string" ? registration.name : "";
  const title = registration.climbTitle || climb.title || climbId;
  return [participant, title].filter(Boolean).join(" · ");
}

function safeRefundPatch(registration, input, user, request, uid) {
  const name = typeof user.displayName === "string" ? user.displayName : "";
  const recordedBy = request.auth.token?.email || name || uid;
  try {
    return refundPatch(registration, input.amount, input.note, input.requestId, recordedBy, Timestamp.now(), uid);
  } catch (error) {
    if (error instanceof Error) {
      throw new HttpsError("failed-precondition", error.message);
    }
    throw error;
  }
}

function isReplay(registration, input, uid) {
  const refunds = Array.isArray(registration.refunds) ? registration.refunds : [];
  const previous = refunds.find((entry) => entry?.id === input.requestId);
  if (!previous) return false;
  if (previous.recordedByUid === uid && previous.amount === input.amount && (previous.note ?? "") === input.note) return true;
  throw new HttpsError("already-exists", "This refund request ID was already used for a different refund.");
}

async function applyRefundTransaction(tx, refs, input, request, uid) {
  const [userSnap, registrationSnap] = await Promise.all([
    tx.get(refs.user),
    tx.get(refs.registration),
  ]);
  if (!userSnap.exists || !registrationSnap.exists) {
    throw new HttpsError("not-found", "The registration or account no longer exists.");
  }

  const user = userSnap.data();
  const registration = registrationSnap.data();
  const climbId = registration.climbId;
  if (typeof climbId !== "string" || !climbId) {
    throw new HttpsError("failed-precondition", "This registration has no valid climb.");
  }
  const climbSnap = await tx.get(db.doc(`climbs/${climbId}`));
  const climb = climbSnap.exists ? climbSnap.data() : {};
  if (!canManageRefund(user, climb)) {
    throw new HttpsError("permission-denied", "You cannot manage refunds for this climb.");
  }

  // The entry and audit commit together. Check replay before revalidating the reduced balance.
  if (isReplay(registration, input, uid)) return;
  const update = safeRefundPatch(registration, input, user, request, uid);
  tx.update(refs.registration, update);
  tx.set(refs.audit, {
    actorUid: uid,
    actorName: request.auth.token?.email || user.displayName || "Officer",
    action: "refund recorded",
    targetType: "registration",
    targetId: input.registrationId,
    targetLabel: refundTargetLabel(registration, climb, climbId),
    details: `₱${update.refunds[update.refunds.length - 1].amount}`,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export const recordRegistrationRefund = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in again.");
  const input = inputOf(request.data);
  const refs = {
    user: db.doc(`users/${uid}`),
    registration: db.doc(`registrations/${input.registrationId}`),
    audit: db.collection("auditLog").doc(),
  };
  await db.runTransaction((tx) => applyRefundTransaction(tx, refs, input, request, uid));
  return { success: true };
});
