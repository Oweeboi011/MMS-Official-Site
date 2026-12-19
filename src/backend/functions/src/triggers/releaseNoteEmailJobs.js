// Works one queued release-note email job (created by sendReleaseNoteEmail):
// sends in batches, writes progress to the job after every
// batch, and stamps the note when done. A 9-minute budget at ~10 emails per
// batch covers a few thousand members per job.

import * as logger from "firebase-functions/logger";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { hasEmailCredentials, sendEmail } from "../email/sendEmail.js";
import { logFailedRequest } from "../shared/registrationOps.js";
import { sendInBatches } from "../shared/batchSend.js";
import { emailRecipients, renderReleaseNoteEmail, cursorOf, isAfter } from "../callables/releaseNotes.js";
import { db } from "../shared/admin.js";

function setDeliveryState(jobRef, noteRef, jobId, status, jobPatch, notePatch = {}) {
  return db.runTransaction(async (tx) => {
    const job = (await tx.get(jobRef)).data();
    if (job?.status !== "sending") return false;
    const note = await tx.get(noteRef);
    tx.update(jobRef, { status, ...jobPatch });
    if (note.exists && note.data().emailJob?.id === jobId) tx.update(noteRef, { emailJob: { id: jobId, status }, ...notePatch });
    return true;
  });
}

function preflightError(note) {
  if (!note.exists) return "Release note no longer exists.";
  if (note.data().status !== "published") return "Note was unpublished before sending.";
  if (note.data().emailSentAt) return "This release note was already emailed.";
  if (process.env.EMAILS_ENABLED !== "true") return "Email sending is disabled.";
  if (!hasEmailCredentials()) return "Email credentials are not configured.";
  return "";
}

// Start only if this job is still queued and still the note's current job.
// A job whose lock expired and was replaced (or an event delivered twice)
// stops here instead of emailing everyone again.
function claim(jobRef, noteRef, jobId) {
  return db.runTransaction(async (tx) => {
    const job = (await tx.get(jobRef)).data();
    if (job?.status !== "queued" || job.deliveryUncertain === true) return "skip";
    const note = await tx.get(noteRef);
    if (note.exists && note.data().emailJob?.id !== jobId) {
      tx.update(jobRef, { status: "superseded" });
      return "skip";
    }
    const error = preflightError(note);
    if (error) {
      tx.update(jobRef, { status: "failed", deliveryUncertain: false, error });
      if (note.exists) tx.update(noteRef, { emailJob: { id: jobId, status: "failed" } });
      return error;
    }
    tx.update(jobRef, { status: "sending", heartbeatAt: Date.now(), deliveryUncertain: true });
    tx.update(noteRef, { emailJob: { id: jobId, status: "sending" } });
    return note.data();
  });
}

async function runJob(jobId, job, deps = {}) {
  const jobRef = db.doc(`releaseNoteEmailJobs/${jobId}`);
  const noteRef = db.doc(`releaseNotes/${job.releaseNoteId}`);
  const claimed = await claim(jobRef, noteRef, jobId);
  if (claimed === "skip") {
    logger.info("[releaseNoteEmailJobs] Skipped: not queued or replaced", { jobId });
    return;
  }
  if (typeof claimed === "string") {
    await logFailedRequest({ type: "email", source: "releaseNoteEmailJobs", message: claimed });
    return;
  }
  const { subject, html } = renderReleaseNoteEmail(claimed);
  const recipients = (await emailRecipients()).filter((u) => isAfter(u, job.afterCursor));
  await jobRef.update({ total: recipients.length, heartbeatAt: Date.now() });

  const result = await sendInBatches(recipients, {
    send: async (u) => {
      if (!await sendEmail({ to: u.email, toName: u.displayName || u.email, subject, html })) {
        throw new Error("Email sending is disabled.");
      }
    },
    onProgress: ({ sent, failed }) =>
      jobRef.update({ sent, failed, lastCursor: cursorOf(recipients[sent + failed - 1]), heartbeatAt: Date.now() }),
    onFailure: async (u, message) => {
      const safeMessage = /^Brevo API error \d{3}$/.test(message) ? message : "Email delivery failed; provider outcome may be unknown.";
      await db.doc(`releaseNoteEmailJobs/${jobId}/failedRecipients/${u.id}`).set({
        message: safeMessage, createdAt: FieldValue.serverTimestamp(),
      });
      await logFailedRequest({ type: "email", source: "releaseNoteEmailJobs", message: `Job ${jobId}: ${safeMessage}`, userId: u.id });
    },
    ...deps,
  });

  const status = result.failed ? "partial" : "done";
  const emailSentCount = (job.sentBefore || 0) + result.sent;
  const summary = status === "done" ? { emailSentAt: FieldValue.serverTimestamp(), emailSentCount } : { emailSentCount };
  const saved = await setDeliveryState(jobRef, noteRef, jobId, status, {
    heartbeatAt: Date.now(), finishedAt: FieldValue.serverTimestamp(), deliveryUncertain: false,
  }, summary);
  if (!saved) throw new Error("Email job changed before its delivery result could be recorded.");
  logger.info("[releaseNoteEmailJobs] Finished", { jobId, status, ...result });
}

export { runJob as runReleaseNoteEmailJob };

export const onReleaseNoteEmailJobCreated = onDocumentCreated(
  {
    document: "releaseNoteEmailJobs/{jobId}",
    database: "openclimbs",
    secrets: ["BREVO_API_KEY", "BREVO_FROM_EMAIL"],
    timeoutSeconds: 540,
    // One job at a time keeps the send rate predictable for Brevo.
    maxInstances: 1,
  },
  async (event) => {
    const jobId = event.params.jobId;
    try {
      await runJob(jobId, event.data.data());
    } catch {
      const message = "Email job stopped before its delivery state could be confirmed. Review existing progress before retrying.";
      logger.error("[releaseNoteEmailJobs] Failed", { jobId, message });
      const { releaseNoteId } = event.data.data();
      const jobRef = db.doc(`releaseNoteEmailJobs/${jobId}`);
      if (releaseNoteId) {
        await setDeliveryState(jobRef, db.doc(`releaseNotes/${releaseNoteId}`), jobId, "failed", {
          error: message, deliveryUncertain: true,
        });
      }
      await logFailedRequest({ type: "email", source: "releaseNoteEmailJobs", message: `Job ${jobId}: ${message}` });
    }
  },
);
