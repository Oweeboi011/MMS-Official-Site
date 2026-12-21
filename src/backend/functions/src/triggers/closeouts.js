import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { getOfficerContacts } from "../shared/registrationOps.js";
import { closeoutRecipients } from "../shared/closeouts.js";
import { isClimbCancelled, isClimbPostponed } from "../shared/climbStatus.js";
import { db } from "../shared/admin.js";

const DAYS_TO_FILE = 7;
const manilaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
});

function plannedDay(value) {
  const date = typeof value === "string" ? new Date(value) : value?.toDate?.() ?? value;
  return date instanceof Date && Number.isFinite(date.getTime()) ? manilaDay.format(date) : "";
}

function plannedDates(climb) {
  if (typeof climb.dateLabel === "string" && climb.dateLabel.trim()) return climb.dateLabel.trim();
  const start = plannedDay(climb.startDate);
  const end = plannedDay(climb.endDate);
  if (start && end && start !== end) return `${start} to ${end}`;
  return start || end || String(climb.dates || "");
}

function notification(userId, title, message, link) {
  return {
    userId,
    type: "climb_closeout_required",
    title,
    message,
    link,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  };
}

function planSnapshot(climb, climbId) {
  const itinerary = Array.isArray(climb.itinerary) ? climb.itinerary.map((day) => ({
    day: String(day?.day || ""),
    entries: Array.isArray(day?.entries) ? day.entries.map((entry) => ({
      time: String(entry?.time || ""),
      activity: String(entry?.activity || ""),
    })) : [],
  })) : [];
  return {
    title: String(climb.title || climbId),
    dates: plannedDates(climb),
    location: String(climb.location || ""),
    itinerary,
  };
}

function needsCloseout(climb) {
  return climb?.status === "completed" && climb.type !== "training" &&
    !isClimbCancelled(climb) && !isClimbPostponed(climb);
}

function notifyCompletion(tx, climbId, climb, assigned, admins) {
  for (const userId of assigned) {
    const id = `closeout_required_${climbId}_${userId}`;
    tx.set(db.collection("notifications").doc(id), notification(
      userId,
      "Post-climb report required",
      `File the post-climb and financial reports for ${climb.title || "your climb"} within seven days.`,
      `/admin/climbs/${climbId}`,
    ));
  }
  for (const userId of admins) {
    const id = `closeout_assignment_${climbId}_${userId}`;
    tx.set(db.collection("notifications").doc(id), notification(
      userId,
      "Post-climb report: officer assignment needs follow-up",
      `Check officer links and filing access for ${climb.title || "a completed climb"}. Assign an admin or contributor to file the reports.`,
      "/admin/closeouts",
    ));
  }
}

export const onClimbCompletedForCloseout = onDocumentUpdated(
  { document: "climbs/{climbId}", database: "openclimbs" },
  async (event) => {
    const before = event.data.before.data();
    const climb = event.data.after.data();
    if (before.status === "completed" || !needsCloseout(climb)) return;

    const climbId = event.params.climbId;
    const completedAt = new Date(event.time);
    if (!Number.isFinite(completedAt.getTime())) throw new Error("Climb completion event has no valid timestamp.");
    const dueAt = Timestamp.fromDate(new Date(completedAt.getTime() + DAYS_TO_FILE * 86400000));
    const reportRef = db.doc(`climbCloseouts/${climbId}`);
    const climbRef = db.doc(`climbs/${climbId}`);

    await db.runTransaction(async (tx) => {
      const [latestClimb, current] = await Promise.all([tx.get(climbRef), tx.get(reportRef)]);
      const saved = current.data();
      if (!needsCloseout(latestClimb.data()) || saved?.completionRecordedAt) return;
      const officers = await getOfficerContacts(climbId, latestClimb.data());
      const { assigned, assignmentMissing, admins } = await closeoutRecipients(tx, db, officers);
      const completionFields = {
        climbId,
        title: String(climb.title || climbId),
        climbType: String(climb.type || "minor"),
        planSnapshot: planSnapshot(climb, climbId),
        historical: false,
        completedAt: Timestamp.fromDate(completedAt),
        dueAt,
        officerAssignmentMissing: assignmentMissing,
        completionRecordedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (current.exists) {
        tx.update(reportRef, completionFields);
      } else {
        tx.create(reportRef, {
          ...completionFields,
          status: "missing",
          submissionVersion: 0,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      if (["missing", "draft"].includes(saved?.status ?? "missing")) notifyCompletion(tx, climbId, climb, assigned, admins);
    });
  },
);
