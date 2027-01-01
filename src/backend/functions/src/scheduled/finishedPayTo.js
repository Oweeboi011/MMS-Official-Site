import * as logger from "firebase-functions/logger";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { isClimbCancelled } from "../shared/climbStatus.js";

const FIELDS = ["gcashName", "gcashNumber", "gcashQrUrl"];

// A finished climb's own GCash details, or null when there is nothing to hide.
export function finishedPayTo(climb) {
  if (!climb || (climb.status !== "completed" && !isClimbCancelled(climb))) return null;
  const payTo = Object.fromEntries(FIELDS.map((f) => [f, String(climb[f] ?? "").trim()]));
  return Object.values(payTo).some(Boolean) ? payTo : null;
}

// climbs is public: once a climb is over, its GCash moves to climbPrivate, which only its registrants and managers read.
export async function hideFinishedPayTo() {
  const snap = await db.collection("climbs").select("status", "cancellationStatus", ...FIELDS).get();
  const due = snap.docs.filter((d) => finishedPayTo(d.data()));
  for (const d of due) {
    await db.runTransaction(async (tx) => {
      const typed = finishedPayTo((await tx.get(d.ref)).data());
      if (!typed) return;
      const ref = db.doc(`climbPrivate/${d.id}`);
      const saved = (await tx.get(ref)).data()?.payTo ?? {};
      // The editor shows blanks after the move, so a correction to one field keeps the other two.
      const payTo = Object.fromEntries(FIELDS.map((f) => [f, typed[f] || saved[f] || ""]));
      tx.set(ref, { payTo }, { mergeFields: ["payTo"] });
      tx.update(d.ref, Object.fromEntries(FIELDS.map((f) => [f, FieldValue.delete()])));
    });
  }
  logger.info("[hideFinishedPayTo] done", { checked: snap.size, moved: due.length });
  return due.length;
}
