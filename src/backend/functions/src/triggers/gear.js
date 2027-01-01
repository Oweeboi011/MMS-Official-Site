import * as logger from "firebase-functions/logger";
import { Timestamp } from "firebase-admin/firestore";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { db } from "../shared/admin.js";
import { DELETED_HOLDER, gearChanges } from "../shared/gearHistory.js";

const GIVE_UP_MS = 6 * 3600 * 1000; // a fault that never clears must not retry for a week

// Written here, not by the page, so no change to a holder is missed. Ids come from the event: a retry rewrites, never doubles.
export const onGearWritten = onDocumentWritten({ document: "gear/{gearId}", database: "openclimbs", retry: true }, async (event) => {
  const at = new Date(event.time);
  if (Date.now() - at.getTime() > GIVE_UP_MS) {
    logger.error("[onGearWritten] Gave up; borrow history entry missing", { gearId: event.params.gearId, eventId: event.id });
    return;
  }
  const changes = gearChanges(event.data.before?.data(), event.data.after?.data());
  if (!changes.length) return;
  // A late retry must not bring back the name of an account deleted meanwhile.
  await db.runTransaction(async (tx) => {
    const accounts = await Promise.all(changes.map((c) => c.uid ? tx.get(db.doc(`users/${c.uid}`)) : null));
    changes.forEach((change, i) => {
      const gone = accounts[i] && !accounts[i].exists;
      tx.set(db.doc(`gearHistory/${event.id}-${i}`), { ...change, ...(gone && { uid: "", name: DELETED_HOLDER }), gearId: event.params.gearId, at: Timestamp.fromDate(at) });
    });
  });
});
