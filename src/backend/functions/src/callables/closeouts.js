import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { db } from "../shared/admin.js";
import { closeoutFinancials, mayFileCloseout, mmsIncomeCollected } from "../shared/closeouts.js";
import { closeoutDetailsInput, contactsSnapshot, expenseLines, feeStatement, rosterSnapshot } from "../shared/closeoutDetails.js";
import { isClimbCancelled, isClimbPostponed } from "../shared/climbStatus.js";
import { getFeeItems, getPaymentEntries, outstandingAfterVerification } from "../paymentMath.js";

const EXECS = "execom";
const ACTIVE_REGISTRATIONS = new Set(["pending", "confirmed", "waitlisted"]);

function validClimbId(value) {
  return typeof value === "string" && value.length > 0 &&
    !value.includes("/") && value.length <= 128;
}

function handoverInput(data) {
  const handoverDate = data.handoverDate ?? "";
  const recipient = data.recipient ?? "";
  const dateIsValid = typeof handoverDate === "string" &&
    (!handoverDate || /^\d{4}-\d{2}-\d{2}$/.test(handoverDate));
  if (!dateIsValid || typeof recipient !== "string" || recipient.length > 120) {
    throw new HttpsError("invalid-argument", "Enter a valid handover date and recipient.");
  }
  return { handoverDate, recipient: recipient.trim() };
}

function validText(value, maxLength) {
  return typeof value === "string" && value.length <= maxLength;
}

function validAttendanceInput(value) {
  return Array.isArray(value) &&
    value.every((person) => typeof person === "string" && person.length <= 256) &&
    new Set(value).size === value.length;
}

function validRequestId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function validSaveRequest(data) {
  return ["draft", "submitted"].includes(data.status) && validRequestId(data.requestId) &&
    Number.isSafeInteger(data.expectedRevision) && data.expectedRevision >= 0;
}

function validReportInput(data) {
  return validSaveRequest(data) &&
    validText(data.narrative, 5000) &&
    validText(data.actualItinerary ?? "", 5000) &&
    validText(data.actualDates ?? "", 200) &&
    validText(data.actualLocation ?? "", 200) &&
    validText(data.feedback ?? "", 5000) &&
    validAttendanceInput(data.attendance ?? []);
}

function validSubmittedReport(data) {
  if (data.status !== "submitted") return true;
  const required = [data.narrative, data.actualDates, data.actualLocation, data.actualItinerary];
  return required.every((value) => typeof value === "string" && value.trim()) &&
    data.attendanceConfirmed === true;
}

function inputOf(data) {
  if (!data || !validClimbId(data.climbId)) {
    throw new HttpsError("invalid-argument", "A valid climb is required.");
  }
  if (!validReportInput(data)) {
    throw new HttpsError("invalid-argument", "Enter a valid closeout report.");
  }
  if (!validSubmittedReport(data)) {
    throw new HttpsError("invalid-argument", "Add the post-climb summary, actual climb details, and itinerary, then confirm the attendance list.");
  }
  const attendance = data.attendance ?? [];
  const { handoverDate, recipient } = handoverInput(data);
  const details = closeoutDetailsInput(data.details);
  if (!details) throw new HttpsError("invalid-argument", "Check the report template fields: one is too long or a photo link isn't https.");
  return {
    climbId: data.climbId,
    status: data.status,
    requestId: data.requestId,
    expectedRevision: data.expectedRevision,
    narrative: data.narrative.trim(),
    actualDates: (data.actualDates ?? "").trim(),
    actualLocation: (data.actualLocation ?? "").trim(),
    actualItinerary: (data.actualItinerary ?? "").trim(),
    feedback: (data.feedback ?? "").trim(),
    attendance,
    attendanceConfirmed: data.attendanceConfirmed === true,
    details,
    handoverDate,
    recipient: recipient.trim(),
  };
}

function assertHandover(input, financial) {
  if (input.status === "submitted" && financial.handoverAmount > 0 &&
      (!input.handoverDate || !input.recipient)) {
    throw new HttpsError("failed-precondition", "Record the handover date and ExeCom recipient before submitting.");
  }
}

function reportStatus(input, existing) {
  if (input.status === "submitted") return "submitted";
  if (existing.review?.status === "changes_requested") return "changes_requested";
  return "draft";
}

function safeReportPatch(input, financial, caller, existing, now) {
  assertHandover(input, financial);
  const submissionVersion = input.status === "submitted"
    ? Number(existing.submissionVersion || 0) + 1
    : Number(existing.submissionVersion || 0);
  const isSubmitted = input.status === "submitted";
  return {
    climbId: input.climbId,
    title: existing.title || "",
    status: reportStatus(input, existing),
    postClimb: {
      narrative: input.narrative,
      actualDates: input.actualDates,
      actualLocation: input.actualLocation,
      actualItinerary: input.actualItinerary,
      feedback: input.feedback,
      attendance: input.attendance,
      attendanceConfirmed: input.attendanceConfirmed,
      details: input.details,
      filedBy: caller.uid,
      filedByName: caller.name || "",
      ...(isSubmitted ? { filedAt: now } : {}),
    },
    financial: {
      ...financial,
      handoverDate: input.handoverDate,
      recipient: input.recipient,
    },
    ...(isSubmitted ? {
      submittedAt: now,
      submissionVersion,
      review: { status: "pending", note: "", submittedAt: now },
    } : {}),
    updatedAt: now,
    updatedBy: caller.uid,
    revision: input.expectedRevision + 1,
    lastRequestId: input.requestId,
    lastRequestHash: requestHash(input, caller.uid),
  };
}

function filedSnapshot(patch) {
  return {
    version: patch.submissionVersion,
    title: patch.title,
    submittedAt: patch.submittedAt,
    submittedBy: patch.postClimb.filedBy,
    postClimb: patch.postClimb,
    financial: patch.financial,
    planSnapshot: patch.planSnapshot,
  };
}

async function loadCloseoutContext(tx, refs) {
  const [userSnap, climbSnap, registrationSnap, expenseSnap, privateSnap, closeoutSnap, contactsSnap] = await Promise.all([
    tx.get(refs.user),
    tx.get(refs.climb),
    tx.get(refs.registrations),
    tx.get(refs.expenses),
    tx.get(refs.private),
    tx.get(refs.closeout),
    tx.get(refs.contacts),
  ]);
  return { userSnap, climbSnap, registrationSnap, expenseSnap, privateSnap, closeoutSnap, contactsSnap };
}

function assertAccountsExist(userSnap, climbSnap) {
  if (!userSnap.exists || !climbSnap.exists) {
    throw new HttpsError("not-found", "The climb or account no longer exists.");
  }
}

function assertMayFile(caller) {
  if (!mayFileCloseout(caller)) {
    throw new HttpsError("permission-denied", "You cannot file reports for this climb.");
  }
}

function assertEditable(existing) {
  if (existing.review?.status === "approved" ||
      (existing.status === "submitted" && existing.review?.status === "pending")) {
    throw new HttpsError("failed-precondition", "This report cannot be changed until ExeCom requests corrections.");
  }
}

function assertCompletedOpenClimb(climb) {
  if (climb.status !== "completed" || climb.type === "training" ||
      isClimbCancelled(climb) || isClimbPostponed(climb)) {
    throw new HttpsError("failed-precondition", "Reports are required only for completed Open Climbs.");
  }
}

function registrationPricing(registration, climb, privateData) {
  const hasLines = (fees) => Array.isArray(fees) && fees.length > 0;
  let unpriced = !hasLines(climb.fees) && !hasLines(registration.feeBreakdown);
  let expected = 0;
  for (const item of getFeeItems(registration, climb, privateData)) {
    // Match paymentMath's peso parsing, but distinguish a missing price from an explicit zero.
    const amount = Number.parseFloat(String(item.amount ?? "").replace(/[^0-9.]/g, ""));
    if (Number.isFinite(amount)) expected += amount;
    else unpriced = true;
  }
  return { expected, unpriced };
}

function reportFinancials(registrationSnap, expenseSnap, climb, privateData) {
  const registrations = registrationSnap.docs.map((registration) => ({ id: registration.id, ...registration.data() }));
  const expenses = expenseSnap.exists && Array.isArray(expenseSnap.data().items) ? expenseSnap.data().items : [];
  const mmsIncome = registrations.reduce(
    (sum, registration) => sum + mmsIncomeCollected(registration, climb, privateData),
    0,
  );
  const financial = closeoutFinancials(registrations, expenses, mmsIncome);
  const cents = (value) => Math.round((Number(value) || 0) * 100);
  let outstandingCents = 0;
  let unpricedRegistrations = 0;
  for (const registration of registrations) {
    if (!ACTIVE_REGISTRATIONS.has(registration.status)) continue;
    const { expected, unpriced } = registrationPricing(registration, climb, privateData);
    if (unpriced) unpricedRegistrations += 1;
    outstandingCents += cents(outstandingAfterVerification(registration, expected));
  }
  financial.outstandingBalances = outstandingCents / 100;
  Object.assign(financial, feeStatement(registrations, climb, privateData, (r) => ACTIVE_REGISTRATIONS.has(r.status)), { expenseLines: expenseLines(expenses) });
  financial.unpricedRegistrations = unpricedRegistrations;
  financial.unverifiedPayments = registrations.reduce(
    (sum, registration) => sum + getPaymentEntries(registration)
      .filter((payment) => payment.status === "submitted")
      .reduce((subtotal, payment) => subtotal + cents(payment.amount), 0),
    0,
  ) / 100;
  return financial;
}

async function notifyReviewers(tx, reviewers, input, patch, climb) {
  for (const reviewer of reviewers.docs) {
    tx.set(db.collection("notifications").doc(`closeout_review_${input.climbId}_${patch.submissionVersion}_${reviewer.id}`), {
      userId: reviewer.id,
      type: "climb_closeout_review",
      title: "Open Climb report ready for review",
      message: `Post-climb and financial reports for ${climb.title || "an Open Climb"} are ready.`,
      link: "/admin/closeouts",
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
}

function validAttendance(registrationSnap, attendance) {
  const allowed = new Set();
  for (const registration of registrationSnap.docs) {
    allowed.add(registration.id);
    const guests = registration.data().guests;
    if (Array.isArray(guests)) {
      guests.forEach((_, index) => allowed.add(`${registration.id}:guest:${index}`));
    }
  }
  if (attendance.some((person) => !allowed.has(person))) {
    throw new HttpsError("failed-precondition", "The registration roster changed. Reload it and update attendance before saving.");
  }
}

function requestHash(input, uid) {
  return createHash("sha256").update(JSON.stringify([uid, input])).digest("hex");
}

function alreadySaved(existing, input, uid) {
  if (existing.lastRequestId === input.requestId) {
    if (existing.lastRequestHash === requestHash(input, uid)) return true;
    throw new HttpsError("failed-precondition", "This save ID was already used for a different request.");
  }
  if ((existing.revision ?? 0) !== input.expectedRevision) {
    throw new HttpsError("failed-precondition", "The report changed since you opened it. Load the saved report before making another change.");
  }
  return false;
}

const callerName = (caller) => String(caller.name || caller.email || "");

// Contacts and roster names as they were at filing, so the filed report doesn't change with later edits.
function filingSnapshots(context) {
  return {
    contacts: contactsSnapshot(context.contactsSnap.exists ? context.contactsSnap.data() : null),
    roster: rosterSnapshot(context.registrationSnap.docs),
  };
}

async function writeCloseout(tx, request, input, refs) {
  const context = await loadCloseoutContext(tx, refs);
  assertAccountsExist(context.userSnap, context.climbSnap);
  const caller = context.userSnap.data();
  const climb = context.climbSnap.data();
  assertMayFile(caller);
  assertCompletedOpenClimb(climb);
  const existing = context.closeoutSnap.data() || {};
  if (alreadySaved(existing, input, request.auth.uid)) return;
  assertEditable(existing);
  validAttendance(context.registrationSnap, input.attendance);
  validAttendance(context.registrationSnap, input.details.preClimb);
  const privateData = context.privateSnap.exists ? context.privateSnap.data() : {};
  const financial = reportFinancials(context.registrationSnap, context.expenseSnap, climb, privateData);
  const reviewers = input.status === "submitted"
    ? await tx.get(db.collection("users").where("groups", "array-contains", EXECS))
    : null;
  const patch = safeReportPatch(input, financial, { uid: request.auth.uid, name: callerName(caller) }, existing, Timestamp.now());
  Object.assign(patch.postClimb, filingSnapshots(context));
  patch.title = String(climb.title || input.climbId);
  patch.climbType = String(climb.type || "minor");
  patch.planSnapshot = existing.planSnapshot || null;
  patch.historical = existing.historical === true || !context.closeoutSnap.exists;
  tx.set(refs.closeout, patch, { merge: true });
  if (input.status === "submitted") {
    const versionRef = db.doc(`climbCloseouts/${input.climbId}/versions/${patch.submissionVersion}`);
    tx.create(versionRef, filedSnapshot(patch));
  }
  if (reviewers) await notifyReviewers(tx, reviewers, input, patch, climb);
}

export const recordClimbCloseout = onCall(async (request) => {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "Sign in again.");
  const input = inputOf(request.data);
  const refs = {
    user: db.doc(`users/${request.auth.uid}`),
    climb: db.doc(`climbs/${input.climbId}`),
    registrations: db.collection("registrations").where("climbId", "==", input.climbId),
    expenses: db.doc(`climbExpenses/${input.climbId}`),
    private: db.doc(`climbPrivate/${input.climbId}`),
    closeout: db.doc(`climbCloseouts/${input.climbId}`),
    contacts: db.doc(`climbContacts/${input.climbId}`),
  };
  await db.runTransaction((tx) => writeCloseout(tx, request, input, refs));
  return { success: true };
});

function reviewInput(data) {
  if (!data || !validClimbId(data.climbId) ||
      !Number.isSafeInteger(data.submissionVersion) || data.submissionVersion < 1 ||
      !["approved", "changes_requested"].includes(data.outcome) ||
      typeof (data.note ?? "") !== "string" || (data.note ?? "").length > 1000) {
    throw new HttpsError("invalid-argument", "Enter a valid review decision.");
  }
  return {
    climbId: data.climbId,
    submissionVersion: data.submissionVersion,
    outcome: data.outcome,
    note: (data.note ?? "").trim(),
    confirmHandover: data.confirmHandover === true,
  };
}

function assertReviewer(user) {
  if (user.role !== "admin" && !(user.groups ?? []).includes(EXECS)) {
    throw new HttpsError("permission-denied", "Only ExeCom can review Open Climb reports.");
  }
}

function assertReviewStatus(closeout) {
  if (closeout.status !== "submitted" || closeout.review?.status === "approved") {
    throw new HttpsError("failed-precondition", "Only a submitted, unapproved report can be reviewed.");
  }
}

function assertReviewOutcome(input) {
  if (input.outcome === "changes_requested" && !input.note) {
    throw new HttpsError("invalid-argument", "Explain what needs correction.");
  }
}

function assertHandoverConfirmation(input, closeout) {
  if (input.outcome === "approved" && closeout.financial?.handoverAmount > 0 && !input.confirmHandover) {
    throw new HttpsError("failed-precondition", "Confirm receipt of the recorded handover before approving.");
  }
}

function assertReviewable(user, closeout, input) {
  assertReviewer(user);
  if (closeout.submissionVersion !== input.submissionVersion) {
    throw new HttpsError("failed-precondition", "A different version was filed. Review the latest report before deciding.");
  }
  assertReviewStatus(closeout);
  assertReviewOutcome(input);
  assertHandoverConfirmation(input, closeout);
}

function reviewPatch(input, uid, closeout, reviewedAt) {
  return {
    status: input.outcome === "changes_requested" ? "changes_requested" : closeout.status,
    review: {
      status: input.outcome,
      note: input.note,
      reviewedBy: uid,
      reviewedAt,
      ...(input.outcome === "approved" && input.confirmHandover
        ? { handoverConfirmedAt: reviewedAt, handoverConfirmedBy: uid }
        : {}),
    },
    updatedAt: reviewedAt,
    updatedBy: uid,
  };
}

function auditRecord(request, uid, user, input, closeout) {
  return {
    actorUid: uid,
    actorName: request.auth.token?.email || user.displayName || "ExeCom",
    action: `closeout ${input.outcome}`,
    targetType: "climb",
    targetId: input.climbId,
    targetLabel: String(closeout.title || input.climbId),
    details: input.note,
    createdAt: FieldValue.serverTimestamp(),
  };
}

function reviewNotification(tx, input, closeout) {
  const userId = closeout.postClimb?.filedBy;
  if (typeof userId !== "string" || !userId) return;
  const approved = input.outcome === "approved";
  tx.set(db.collection("notifications").doc(`closeout_result_${input.climbId}_${closeout.submissionVersion || 0}_${userId}`), {
    userId,
    type: "climb_closeout_review_result",
    title: approved ? "ExeCom approved the post-climb report" : "ExeCom requested post-climb report changes",
    message: approved ? "Your post-climb and financial reports were approved." : `ExeCom requested changes: ${input.note}`,
    link: `/admin/climbs/${input.climbId}`,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export const reviewClimbCloseout = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in again.");
  const input = reviewInput(request.data);
  const userRef = db.doc(`users/${uid}`);
  const closeoutRef = db.doc(`climbCloseouts/${input.climbId}`);
  const auditRef = db.collection("auditLog").doc();

  await db.runTransaction(async (tx) => {
    const [userSnap, closeoutSnap] = await Promise.all([tx.get(userRef), tx.get(closeoutRef)]);
    if (!userSnap.exists || !closeoutSnap.exists) {
      throw new HttpsError("not-found", "The closeout report or account no longer exists.");
    }
    const user = userSnap.data();
    const closeout = closeoutSnap.data();
    const reviewedAt = Timestamp.now();
    assertReviewable(user, closeout, input);
    tx.update(closeoutRef, reviewPatch(input, uid, closeout, reviewedAt));
    tx.set(auditRef, auditRecord(request, uid, user, input, closeout));
    reviewNotification(tx, input, closeout);
  });
  return { success: true };
});
