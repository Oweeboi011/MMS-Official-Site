import * as logger from "firebase-functions/logger";
import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { db } from "../shared/admin.js";
import { logFailedRequest } from "../shared/registrationOps.js";
import { eventStaff, linkedRecord, newStaff, registerStaff } from "../shared/staffRegistration.js";

// One person failing never stops the others; the failure shows in the admin error list.
async function register(climbId, people, eventTitle, source, statuses) {
  for (const person of people) {
    try {
      const result = await registerStaff(db, climbId, person, eventTitle, statuses);
      logger.info(`[${source}] ${result}`, { climbId, uid: person.uid });
    } catch (err) {
      logger.error(`[${source}] Failed`, { climbId, uid: person.uid, err: err.message });
      await logFailedRequest({ type: "registration", source, message: err.message, userId: person.uid, climbId });
    }
  }
}

export const onTrainingEventStaffed = onDocumentWritten({ document: "contentEntries/{id}", database: "openclimbs" }, async (event) => {
  const after = event.data.after?.data();
  const people = newStaff(event.data.before?.data(), after);
  if (people.length) await register(linkedRecord(after), people, after.title || "a training event", "onTrainingEventStaffed");
});

// Staff listed while the record was still a draft or planned are registered when it opens.
export const onTrainingRecordOpened = onDocumentUpdated({ document: "climbs/{climbId}", database: "openclimbs" }, async (event) => {
  const listed = (c) => ["open", "closed"].includes(c.status);
  const after = event.data.after.data();
  if (after.type !== "training" || !listed(after) || listed(event.data.before.data())) return;
  const id = event.params.climbId;
  const entries = await db.collection("contentEntries").where("data.trainingRecordId", "==", id).get();
  for (const entry of entries.docs.map((d) => d.data()).filter((e) => linkedRecord(e) === id)) {
    await register(id, eventStaff(entry), entry.title || "a training event", "onTrainingRecordOpened");
  }
});

export const onStaffAttended = onDocumentCreated({ document: "eventStaffAttendance/{id}", database: "openclimbs" }, async (event) => {
  const { eventId, uid } = event.data.data();
  const owner = (await db.doc(`eventRosterOwners/${eventId}`).get()).data();
  if (!owner?.entryId) return; // a climb's own roster: its registrations are already on the climb
  const entry = (await db.doc(`contentEntries/${owner.entryId}`).get()).data();
  const climbId = linkedRecord(entry);
  const people = climbId ? eventStaff(entry).filter((p) => p.uid === uid) : [];
  await register(climbId, people, entry?.title || "a training event", "onStaffAttended", ["open", "closed", "completed"]);
});
