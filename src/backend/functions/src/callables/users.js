import * as logger from "firebase-functions/logger";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { sendEmail } from "../email/sendEmail.js";
import { tplWelcome } from "../email/templates.js";
import { logFailedRequest } from "../shared/registrationOps.js";
import { db, adminAuth } from "../shared/admin.js";
import { authUpdateError, profileChanges, validateNewUser } from "../shared/userInput.js";
import { randomUUID } from "node:crypto";
import { beginProfileCorrection, discardProfileCorrection, finishProfileCorrection, prepareProfileCorrection } from "../shared/profileCorrections.js";
import { authAccount, beginAccountDeletion, finishAccountDeletion, prepareAccountDeletion } from "../shared/accountDeletion.js";
import { SITE_ORIGIN } from "../shared/siteUrl.js";

// ── Callable: issue the caller's admin claim from their users/ role ─────────
// syncAdminClaim only fires on users/ writes, so an admin promoted before it
// existed has no claim and storage.rules would deny them members' files.
// AuthContext calls this when the profile says admin but the token doesn't.
// The role is read server-side; the caller can't grant themselves anything.
export const ensureAdminClaim = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "You must be signed in.");
  const snap = await db.doc(`users/${uid}`).get();
  const isAdmin = snap.exists && snap.data().role === "admin";
  if (!isAdmin) return { admin: false };
  if (request.auth.token?.admin === true) return { admin: true };
  try {
    const user = await adminAuth.getUser(uid);
    await adminAuth.setCustomUserClaims(uid, { ...(user.customClaims || {}), admin: true });
    logger.info("[ensureAdminClaim] claim issued", { uid });
    return { admin: true };
  } catch (err) {
    throw new HttpsError("internal", err.message);
  }
});

// ── Callable: admin creates a user account and sends welcome email ─────────────
// An Auth account can be an orphan from an earlier invite that failed before its profile was written: reuse it.
async function claimAuthAccount(email, displayName) {
  try {
    return { userRecord: await adminAuth.createUser({ email, displayName }), isFreshAccount: true };
  } catch (err) {
    if (err.code !== "auth/email-already-exists") throw new HttpsError("internal", err.message);
  }
  let existing;
  try {
    existing = await adminAuth.getUserByEmail(email);
  } catch (lookupErr) {
    throw new HttpsError("internal", lookupErr.message);
  }
  if ((await db.doc(`users/${existing.uid}`).get()).exists) {
    throw new HttpsError("already-exists", "An account with this email already exists.");
  }
  return { userRecord: existing, isFreshAccount: false };
}

// Profile doc plus a password-setup link; a freshly created Auth user is rolled back if either fails.
async function provisionProfile({ userRecord, isFreshAccount }, { email, displayName, role }, callerUid) {
  try {
    await db.doc(`users/${userRecord.uid}`).set({
      displayName,
      email,
      role,
      createdAt: FieldValue.serverTimestamp(),
      addedBy: callerUid,
    });
    return await adminAuth.generatePasswordResetLink(email, { url: `${SITE_ORIGIN}/account/sign-in` });
  } catch (err) {
    if (isFreshAccount) {
      await adminAuth.deleteUser(userRecord.uid).catch((deleteErr) =>
        logger.error("[createUser] Failed to roll back orphaned Auth user", { uid: userRecord.uid, err: deleteErr.message }),
      );
    }
    throw err instanceof HttpsError ? err : new HttpsError("internal", err.message);
  }
}

async function sendWelcome({ email, displayName }, setupLink, uid) {
  try {
    return await sendEmail({
      to: email,
      toName: displayName,
      subject: "Welcome to MMS Open Climbs — Set Up Your Account",
      html: tplWelcome({ displayName, setupLink }),
    });
  } catch (emailErr) {
    logger.error("[createUser] Welcome email failed", { err: emailErr.message });
    await logFailedRequest({ type: "email", source: "createUser", message: emailErr.message, userId: uid });
    return false;
  }
}

// onCall discards the message of a non-HttpsError, so unexpected failures get a reference id the admin can quote.
function unexpectedError(err) {
  const refId = randomUUID();
  logger.error("[createUser] Unexpected error", { refId, err: err.message });
  return new HttpsError("internal", `Unexpected error (ref ${refId}): ${err.message || String(err)}`);
}

export const createUser = onCall({ secrets: ["BREVO_API_KEY", "BREVO_FROM_EMAIL"] }, async (request) => {
  const callerUid = request.auth?.uid;
  if (!callerUid) throw new HttpsError("unauthenticated", "You must be signed in.");

  try {
    const callerSnap = await db.doc(`users/${callerUid}`).get();
    if (!callerSnap.exists || callerSnap.data().role !== "admin") {
      throw new HttpsError("permission-denied", "Only admins can create users.");
    }
    const input = validateNewUser(request.data);
    const account = await claimAuthAccount(input.email, input.displayName);
    const setupLink = await provisionProfile(account, input, callerUid);
    const emailSent = await sendWelcome(input, setupLink, account.userRecord.uid);

    logger.info("[createUser] Created user", { role: input.role, emailSent });
    return { uid: account.userRecord.uid, emailSent };
  } catch (err) {
    throw err instanceof HttpsError ? err : unexpectedError(err);
  }
});

// ── Helper: verify the caller is a signed-in admin, or throw ──────────────────
async function requireAdmin(callerUid) {
  if (!callerUid) throw new HttpsError("unauthenticated", "You must be signed in.");
  const callerSnap = await db.doc(`users/${callerUid}`).get();
  if (!callerSnap.exists || callerSnap.data().role !== "admin") {
    throw new HttpsError("permission-denied", "Only admins can do this.");
  }
  return callerSnap.data();
}

// ── Callable: admin corrects a user's name and/or email ───────────────────────
export const updateUserProfile = onCall(async (request) => {
  try {
    await requireAdmin(request.auth?.uid);
    const { uid } = request.data;
    if (typeof uid !== "string" || !uid || uid.length > 128 || uid.includes("/")) throw new HttpsError("invalid-argument", "A valid uid is required.");
    const changes = profileChanges(request.data);
    const operationId = randomUUID();
    await beginProfileCorrection(db, uid, changes, request.auth.uid, operationId);
    let before;
    try {
      const current = await adminAuth.getUser(uid);
      before = Object.fromEntries(Object.keys(changes).map((key) => [key, current[key] ?? null]));
    } catch (err) {
      await discardProfileCorrection(db, uid, operationId);
      throw authUpdateError(err);
    }
    await prepareProfileCorrection(db, uid, operationId, before);
    try {
      await adminAuth.updateUser(uid, changes);
    } catch (err) {
      if (["auth/email-already-exists", "auth/user-not-found", "auth/invalid-email", "auth/invalid-display-name"].includes(err.code)) {
        await discardProfileCorrection(db, uid, operationId);
        throw authUpdateError(err);
      }
      logger.error("[updateUserProfile] Auth update outcome is unknown; reconciliation required");
      throw new HttpsError("internal", "The sign-in update could not be confirmed. Ask an admin to reconcile this correction before retrying.");
    }
    try {
      await finishProfileCorrection(db, uid, operationId);
    } catch (err) {
      logger.error("[updateUserProfile] Firestore profile save failed after Auth update", { code: err.code });
      throw new HttpsError("internal", "The sign-in profile changed, but account records could not be saved. Ask an admin to reconcile this correction before retrying.");
    }
    return { success: true };
  } catch (err) {
    throw err instanceof HttpsError ? err : new HttpsError("internal", err.message);
  }
});

// If the Auth record is already gone, the Firestore profile is still cleaned up rather than dead-ending on a stale account.
async function deleteAuthUser(uid) {
  try {
    await adminAuth.deleteUser(uid);
  } catch (err) {
    if (err.code !== "auth/user-not-found") throw new HttpsError("internal", err.message);
  }
}

// ── Callable: admin deletes a user's login account and profile ────────────────
export const deleteUserAccount = onCall(async (request) => {
  try {
    const callerUid = request.auth?.uid;
    await requireAdmin(callerUid);

    const { uid } = request.data;
    if (typeof uid !== "string" || !uid || uid.length > 128 || uid.includes("/")) throw new HttpsError("invalid-argument", "A valid uid is required.");
    if (uid === callerUid) {
      throw new HttpsError(
        "failed-precondition",
        "You cannot delete your own account.",
      );
    }

    const operationId = randomUUID();
    await beginAccountDeletion(db, uid, callerUid, operationId);
    try {
      const current = await authAccount(adminAuth, uid);
      await prepareAccountDeletion(db, uid, operationId, current?.metadata.creationTime ?? null);
      await deleteAuthUser(uid);
      await finishAccountDeletion(db, uid, operationId);
    } catch (err) {
      logger.error("[deleteUserAccount] Account deletion needs reconciliation", { code: err.code });
      throw new HttpsError("internal", "Account deletion could not be completed. Ask an admin to reconcile it before retrying.");
    }

    logger.info("[deleteUserAccount] Deleted", { uid });
    return { success: true };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message);
  }
});

export { requireAdmin };

// Trainee search: calendar editors can't read users/, so this hands them names and membership only, never emails.
// One read per account per call; the page caches it (a few hundred accounts, well inside the free reads).
const EDITOR_GROUPS = ["bot", "execom", "tcom"];
export const listAccountNames = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "You must be signed in.");
  const me = (await db.doc(`users/${uid}`).get()).data() ?? {};
  const groups = Array.isArray(me.groups) ? me.groups : [];
  if (me.role !== "admin" && !groups.some((g) => EDITOR_GROUPS.includes(g))) throw new HttpsError("permission-denied", "Only calendar editors can search accounts.");
  const snap = await db.collection("users").select("name", "displayName", "accountType", "membershipStage", "memberNo").get();
  const accounts = snap.docs.map((d) => {
    const v = d.data();
    return { uid: d.id, name: String(v.name || v.displayName || "").trim().slice(0, 120), member: v.accountType === "member", stage: v.memberNo ? "full" : String(v.membershipStage || "") }; // a number means full-fledged (owner 2026-12-21)
  }).filter((a) => a.name);
  return { accounts: accounts.sort((a, b) => a.name.localeCompare(b.name)) };
});

// Members directory: each member's experience level only. Admins may read memberDetails, but it holds health and
// contact details: a bulk read in the browser would ship all of them, so the server sends just the level.
export const listExperienceLevels = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "You must be signed in.");
  if ((await db.doc(`users/${uid}`).get()).data()?.role !== "admin") throw new HttpsError("permission-denied", "Admins only.");
  const snap = await db.collection("memberDetails").select("experienceLevel").get();
  return { levels: Object.fromEntries(snap.docs.flatMap((d) => (typeof d.get("experienceLevel") === "string" ? [[d.id, d.get("experienceLevel")]] : []))) };
});

// Member profile pop-up: committees and batch for signed-in visitors. users/ is admin-only, so the server
// hands out just these two public facts, never contact, health or account details.
export const getProfileFacts = onCall(async (request) => {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "You must be signed in.");
  const uid = typeof request.data?.uid === "string" ? request.data.uid : "";
  if (!uid || uid.length > 128 || uid.includes("/")) throw new HttpsError("invalid-argument", "uid is required.");
  const v = (await db.doc(`users/${uid}`).get()).data() ?? {};
  const groups = Array.isArray(v.groups) ? v.groups.filter((g) => EDITOR_GROUPS.includes(g)) : [];
  const batch = v.accountType === "member" && Number.isInteger(v.memberSince) ? v.memberSince : null;
  return { groups, batch };
});
