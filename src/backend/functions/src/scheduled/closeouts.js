import { createNotification, getOfficerContacts } from "../shared/registrationOps.js";
import { isClimbCancelled, isClimbPostponed } from "../shared/climbStatus.js";
import { closeoutRecipients, isCloseoutOverdue, timestampMillis } from "../shared/closeouts.js";
import { db } from "../shared/admin.js";

const WEEK_MS = 7 * 86400000;

async function notifyOverdue(tx, reportRef, now) {
  const report = await tx.get(reportRef);
  const closeout = report.data();
  if (!isCloseoutOverdue(closeout, now)) return null;
  const climb = await eligibleClimb(tx, closeout);
  if (!climb) return null;
  const officers = await getOfficerContacts(closeout.climbId, climb);
  const { assigned, assignmentMissing, admins } = await closeoutRecipients(tx, db, officers);
  const week = Math.floor((now - timestampMillis(closeout.dueAt)) / WEEK_MS);
  const pending = await Promise.all([...new Set([...assigned, ...admins])].map(async (userId) => {
    const id = `closeout_overdue_${closeout.climbId}_${userId}_${week}`;
    const existing = await tx.get(db.doc(`notifications/${id}`));
    return existing.exists ? null : { id, userId };
  }));
  if (assignmentMissing !== (closeout.officerAssignmentMissing === true)) {
    tx.update(reportRef, { officerAssignmentMissing: assignmentMissing });
  }
  const missing = pending.filter(Boolean);
  for (const notice of missing) await createNotification({
    ...notice,
    type: "climb_closeout_overdue",
    title: "Open Climb report overdue",
    message: overdueMessage(closeout, climb, admins.includes(notice.userId)),
    link: `/admin/climbs/${closeout.climbId}`,
    transaction: tx,
  });
  return missing.length;
}

async function eligibleClimb(tx, closeout) {
  const climbSnap = await tx.get(db.doc(`climbs/${closeout.climbId}`));
  if (!climbSnap.exists) return null;
  const climb = climbSnap.data();
  if (climb.status !== "completed" || climb.type === "training" ||
      isClimbCancelled(climb) || isClimbPostponed(climb)) return null;
  return climb;
}

function overdueMessage(closeout, climb, adminFollowUp) {
  const title = climb.title || "a completed climb";
  const next = closeout.status === "draft"
    ? "A draft is saved but not submitted."
    : "Submit both reports to clear this warning.";
  const followUp = adminFollowUp ? " Check officer account links and filing access." : "";
  return `The post-climb and financial reports for ${title} are overdue. ${next}${followUp}`;
}

export async function remindOpenClimbCloseouts(now = Date.now()) {
  const reports = await db.collection("climbCloseouts").get();
  const counts = { overdue: 0, notifications: 0 };
  for (const report of reports.docs) {
    if (!isCloseoutOverdue(report.data(), now)) continue;
    const sent = await db.runTransaction((tx) => notifyOverdue(tx, report.ref, now));
    if (sent === null) continue;
    counts.overdue++;
    counts.notifications += sent;
  }
  return counts;
}
