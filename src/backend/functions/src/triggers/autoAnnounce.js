import * as logger from "firebase-functions/logger";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { climbAnnouncement, climbWentPublic, merchAnnouncement, merchWentPublic } from "../shared/autoAnnounce.js";

// Fixed id per source: create() fails if it exists, so a retry or re-publish never posts twice, and officers' edits stay.
async function post(id, fields) {
  try {
    await db.doc(`announcements/${id}`).create({ ...fields, publishedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  } catch (err) {
    if (err.code !== 6) logger.error("[autoAnnounce] Failed", { id, err: err.message }); // 6 = ALREADY_EXISTS
  }
}

export const announceClimb = onDocumentWritten({ document: "climbs/{id}", database: "openclimbs" }, async (event) => {
  const before = event.data.before?.data();
  const after = event.data.after?.data();
  if (climbWentPublic(before, after)) await post(`climb-${event.params.id}`, climbAnnouncement(event.params.id, after));
});

export const announceMerch = onDocumentWritten({ document: "merch/{id}", database: "openclimbs" }, async (event) => {
  const before = event.data.before?.data();
  const after = event.data.after?.data();
  if (merchWentPublic(before, after)) await post(`merch-${event.params.id}`, merchAnnouncement(event.params.id, after));
});
