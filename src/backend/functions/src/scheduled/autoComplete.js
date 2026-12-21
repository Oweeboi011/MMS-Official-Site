import * as logger from "firebase-functions/logger";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { isClimbCancelled, isClimbPostponed } from "../shared/climbStatus.js";

const manilaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });

// Due the Manila day after its last day (endDate, else startDate): same rule as the site's "over".
export function isDueToComplete(climb, now = Date.now()) {
  if (!climb || !["open", "closed"].includes(climb.status) || isClimbCancelled(climb) || isClimbPostponed(climb)) return false;
  const last = (climb.endDate ?? climb.startDate)?.toDate?.();
  return !!last && manilaDay.format(last) < manilaDay.format(new Date(now));
}

// Owner 2026-12-21: past climbs become Completed on their own; the completion trigger then opens the closeout.
export async function autoCompletePastClimbs(now = Date.now()) {
  const snap = await db.collection("climbs").where("status", "in", ["open", "closed"]).get();
  const due = snap.docs.filter((d) => isDueToComplete(d.data(), now));
  for (const d of due) {
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(d.ref);
      if (!isDueToComplete(fresh.data(), now)) return;
      tx.update(d.ref, { status: "completed", autoCompletedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      tx.set(db.collection("auditLog").doc(), {
        actorUid: "system", actorName: "Site (daily job)", action: "climb auto-completed", targetType: "climb",
        targetId: d.id, targetLabel: String(fresh.data().title || d.id), details: "Dates passed", createdAt: FieldValue.serverTimestamp(),
      });
    });
  }
  logger.info("[autoCompletePastClimbs] done", { checked: snap.size, completed: due.length });
  return due.length;
}
