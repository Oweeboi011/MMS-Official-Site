import * as logger from "firebase-functions/logger";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { db, adminAuth } from "../shared/admin.js";
import { signInSummary, validUid } from "../shared/signInInfo.js";
import { requireAdmin } from "./users.js";

// ── Callable: sign-in details for every account (admins; Users #10) ──────────
export const listSignInInfo = onCall(async (request) => {
  await requireAdmin(request.auth?.uid);
  const accounts = [];
  let pageToken;
  for (let page = 0; page < 20; page += 1) { // 1000 a page; 20 pages is far past the roster
    const res = await adminAuth.listUsers(1000, pageToken);
    accounts.push(...res.users.map(signInSummary));
    pageToken = res.pageToken;
    if (!pageToken) break;
  }
  return { accounts };
});

// ── Callable: block or allow sign-in without deleting anything (Users #14, owner 2026-12-21) ──
export const setAccountDisabled = onCall(async (request) => {
  const callerUid = request.auth?.uid;
  await requireAdmin(callerUid);
  const { uid, disabled } = request.data ?? {};
  if (!validUid(uid) || typeof disabled !== "boolean") throw new HttpsError("invalid-argument", "A valid uid and disabled flag are required.");
  if (uid === callerUid) throw new HttpsError("failed-precondition", "You cannot disable your own account.");
  try {
    await adminAuth.updateUser(uid, { disabled });
    if (disabled) await adminAuth.revokeRefreshTokens(uid); // signs them out everywhere
  } catch (err) {
    if (err.code === "auth/user-not-found") throw new HttpsError("not-found", "No sign-in account for this person.");
    throw new HttpsError("internal", err.message);
  }
  await db.collection("auditLog").add({ action: disabled ? "account disabled" : "account enabled", targetType: "user", targetId: uid, actorUid: callerUid, createdAt: FieldValue.serverTimestamp() })
    .catch((err) => logger.warn("[setAccountDisabled] audit entry failed", { err: err.message }));
  return { success: true };
});
