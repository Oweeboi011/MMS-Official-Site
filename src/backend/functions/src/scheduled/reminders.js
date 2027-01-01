import * as logger from "firebase-functions/logger";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { FieldValue } from "firebase-admin/firestore";
import { sendEmail } from "../email/sendEmail.js";
import { tplTaskDigest, tplThankYou, tplOfficerOutstandingSummary } from "../email/templates.js";
import { shortName, getOfficerContacts, createNotification } from "../shared/registrationOps.js";
import { db } from "../shared/admin.js";
import { isClimbCancelled, isClimbOver } from "../shared/climbStatus.js";
import { remindOutstandingPaperwork } from "../shared/paperworkReminders.js";
import { isPaymentReminderDay, isThankYouDue, officerSummary, paymentReminder, upcomingReminder } from "./reminderMessages.js";
import { digestSubject, manilaToday, overdueNotice, taskDigests } from "./taskReminderMessages.js";
import { gearNotices } from "./gearReminderMessages.js";
import { remindOpenClimbCloseouts } from "./closeouts.js";
import { autoCompletePastClimbs } from "./autoComplete.js";
import { hideFinishedPayTo } from "./finishedPayTo.js";
import { withTrainingFees } from "../shared/trainingFees.js";
import { SITE_ORIGIN } from "../shared/siteUrl.js";

const logFailure = (what, details) => (err) =>
  logger.error(`[sendReminderNotifications] ${what}`, { ...details, err: err.message });

async function loadClimbs(climbIds) {
  const climbs = {};
  const climbPrivates = {};
  const pricingFailures = new Set();
  await Promise.all(climbIds.map(async (climbId) => {
    const [snap, privSnap] = await Promise.all([db.doc(`climbs/${climbId}`).get(), db.doc(`climbPrivate/${climbId}`).get()]);
    if (privSnap.exists) climbPrivates[climbId] = privSnap.data();
    if (!snap.exists) return;
    const climb = snap.data();
    try {
      climbs[climbId] = await withTrainingFees(db, climbId, climb);
    } catch (err) {
      climbs[climbId] = climb;
      pricingFailures.add(climbId);
      logFailure("Training fees unavailable; skipping payment reminders", { climbId })(err);
    }
  }));
  return { climbs, climbPrivates, pricingFailures };
}

// Safety net for the registrants-only participant list: triggers keep it current, but a climb whose
// registrations haven't changed since the list was introduced would otherwise have none.
function syncParticipantLists(regs, climbIds, climbPrivates) {
  return Promise.all(climbIds.map(async (climbId) => {
    const participants = regs
      .filter((r) => r.climbId === climbId)
      .map((r) => ({ name: shortName(r.name), memberType: r.memberType || "" }));
    if (JSON.stringify(climbPrivates[climbId]?.participants || null) === JSON.stringify(participants)) return;
    await db.doc(`climbPrivate/${climbId}`).set({ participants }, { merge: true })
      .catch(logFailure("participant list", { climbId }));
  }));
}

const isGoingAhead = (climb) => !!climb && !isClimbCancelled(climb);

// Payment, paperwork and upcoming-climb nudges; each re-surfaces as unread until resolved (payment: isPaymentReminderDay).
async function remindRegistrant(reg, { climbs, climbPrivates, pricingFailures }, now, counts) {
  const climb = climbs[reg.climbId];
  const priv = climbPrivates[reg.climbId];
  if (!reg.userId || !isGoingAhead(climb)) return;
  let payment;
  if (!pricingFailures.has(reg.climbId) && isPaymentReminderDay(climb, now)) {
    try {
      payment = paymentReminder(reg, climb, priv);
    } catch (err) {
      pricingFailures.add(reg.climbId);
      logFailure("Pricing failed; skipping payment reminders", { climbId: reg.climbId })(err);
    }
  }
  if (payment) {
    await createNotification(payment);
    counts.paymentReminders++;
  }
  if (!isClimbOver(climb, now)) {
    await remindOutstandingPaperwork(reg, reg.id, climb, reg.climbTitle || climb.title || "your climb");
  }
  const upcoming = upcomingReminder(reg, climb, priv, now);
  if (upcoming) {
    await createNotification(upcoming);
    counts.upcomingReminders++;
  }
}

// Each officer of a climb with outstanding items: bell + email, once per climb per day.
async function notifyOfficers(climbId, climb, summary) {
  const climbUrl = `${SITE_ORIGIN}/admin/climbs/${climbId}`;
  for (const officer of await getOfficerContacts(climbId, climb)) {
    if (officer.userId) {
      await createNotification({
        userId: officer.userId,
        type: "officer_outstanding_summary",
        title: "Outstanding registrant items",
        message: summary.message,
        link: `/admin/climbs/${climbId}`,
        id: `officer_outstanding_${climbId}_${officer.userId}`,
      });
    }
    if (!officer.email) continue;
    await sendEmail({
      to: officer.email,
      toName: officer.name || "",
      subject: `[Action Needed] ${climb.title || "Climb"} — Outstanding Registrant Items`,
      html: tplOfficerOutstandingSummary({
        officerName: officer.name || "there",
        climbTitle: climb.title || "your climb",
        unpaidCount: summary.unpaidCount,
        missingDocsCount: summary.missingDocsCount,
        climbUrl,
      }),
    }).catch(logFailure("Officer summary email failed", { climbId }));
  }
}

async function sendOfficerSummaries(regs, climbIds, climbs, now) {
  let sent = 0;
  for (const climbId of climbIds) {
    const climb = climbs[climbId];
    const summary = officerSummary(climb, regs.filter((r) => r.climbId === climbId), now);
    if (!summary) continue;
    await notifyOfficers(climbId, climb, summary);
    sent++;
  }
  return sent;
}

function claimThankYou(reg) {
  const ref = db.doc(`registrations/${reg.id}`);
  return db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const current = snapshot.data();
    if (!snapshot.exists || current.status !== "confirmed" || current.noShow ||
      current.climbId !== reg.climbId || current.email !== reg.email ||
      current.name !== reg.name || current.userId !== reg.userId ||
      current.thankYouEmailSentAt || current.thankYouEmailAttemptAt) return false;
    tx.update(ref, { thankYouEmailAttemptAt: FieldValue.serverTimestamp() });
    return true;
  });
}

function notifyFeedback(reg, climbId, climb) {
  const ref = db.doc(`registrations/${reg.id}`);
  return db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const current = snapshot.data();
    if (!snapshot.exists || current.status !== "confirmed" || current.noShow ||
      current.climbId !== climbId || current.userId !== reg.userId || current.thankYouFeedbackSentAt) return false;
    const id = `feedback_${climbId}_${reg.userId}`;
    const existing = await tx.get(db.collection("notifications").doc(id));
    if (!existing.exists) {
      await createNotification({
        userId: reg.userId,
        type: "feedback_request",
        title: "How was your climb?",
        message: `Share your feedback on ${climb.title} — it only takes a minute.`,
        link: "/account/climbs",
        id,
        transaction: tx,
      });
    }
    tx.update(ref, { thankYouFeedbackSentAt: FieldValue.serverTimestamp() });
    return !existing.exists;
  });
}

async function thankJoiner(reg, climbId, climb, counts) {
  let emailComplete = !reg.email || Boolean(reg.thankYouEmailSentAt);
  if (!emailComplete) {
    const claimed = process.env.EMAILS_ENABLED !== "true" || await claimThankYou(reg);
    if (!claimed) {
      logger.error("[sendReminderNotifications] Thank-you delivery needs reconciliation or changed during processing", { climbId, registrationId: reg.id });
    } else {
      const sent = await sendEmail({
        to: reg.email,
        toName: reg.name,
        subject: `Thank You for Climbing With Us — ${climb.title} | MMS Open Climbs`,
        html: tplThankYou({
          name: reg.name,
          climbTitle: climb.title,
          appUrl: SITE_ORIGIN,
          feedbackUrl: `${SITE_ORIGIN}/account/climbs`,
          beneficiary: reg.donationReceived ? climb.donationDrive?.beneficiary || "the outreach" : "",
        }),
      }).catch((err) => {
        logFailure("Thank-you email failed", { climbId })(err);
        return false;
      });
      if (sent) {
        await db.doc(`registrations/${reg.id}`).update({
          thankYouEmailSentAt: FieldValue.serverTimestamp(), thankYouEmailAttemptAt: FieldValue.delete(),
        });
        counts.thankYouEmails++;
        emailComplete = true;
      }
    }
  }
  if (reg.userId && !reg.thankYouFeedbackSentAt) {
    if (await notifyFeedback(reg, climbId, climb)) counts.feedbackNotifications++;
  }
  return emailComplete;
}

// Thank-you email + feedback request to every confirmed joiner who showed up, once per finished climb.
async function sendThankYous(regs, climbIds, climbs, now, counts) {
  for (const climbId of climbIds) {
    const climb = climbs[climbId];
    if (!isThankYouDue(climb, now)) continue;
    const joiners = regs.filter((r) => r.climbId === climbId && r.status === "confirmed" && !r.noShow && !r.autoRegistered);
    let complete = true;
    for (const reg of joiners) {
      if (!await thankJoiner(reg, climbId, climb, counts)) complete = false;
    }
    if (complete) await db.doc(`climbs/${climbId}`).update({ thankYouSentAt: FieldValue.serverTimestamp() });
  }
}

// Each task owner gets one email with their overdue and due-this-week tasks. Tasks are new to this site, so it
// does not wait for REMINDERS_ENABLED; sendEmail itself stays off until EMAILS_ENABLED.
async function sendTaskDigests(now) {
  const open = await db.collection("tasks").where("status", "in", ["todo", "doing", "blocked"]).get();
  const today = manilaToday(now);
  const digests = taskDigests(open.docs.map((d) => d.data()), today);
  let handled = 0;
  for (const [uid, digest] of digests) {
    const notice = overdueNotice(uid, digest, today);
    if (notice) await createNotification(notice).catch(logFailure("Overdue task notice failed", { uid }));
    try {
      const user = (await db.doc(`users/${uid}`).get()).data();
      if (!user?.email) continue;
      const name = user.name || user.displayName || "there";
      const sent = await sendEmail({ to: user.email, toName: name, subject: digestSubject(digest), html: tplTaskDigest({ name, ...digest, appUrl: SITE_ORIGIN }) });
      if (sent) handled++;
    } catch (err) {
      logFailure("Task digest email failed", { uid })(err);
    }
  }
  logger.info("[sendReminderNotifications] task digests", { owners: digests.size, handled });
}

// Like tasks, gear is new to this site, so it does not wait for REMINDERS_ENABLED. Bell only, no email.
async function remindGearHolders(now) {
  const gear = await db.collection("gear").select("name", "holders").get();
  const notices = gearNotices(gear.docs.map((d) => d.data()), manilaToday(now));
  for (const notice of notices) await createNotification(notice).catch(logFailure("Gear notice failed", { uid: notice.userId }));
  logger.info("[sendReminderNotifications] gear notices", { people: notices.length });
}

export const sendReminderNotifications = onSchedule(
  {
    schedule: "every day 09:00",
    timeZone: "Asia/Manila",
    secrets: ["BREVO_API_KEY", "BREVO_FROM_EMAIL"],
    maxInstances: 1,
    concurrency: 1,
  },
  async () => {
    await sendTaskDigests(Date.now()).catch(logFailure("Task digests failed", {}));
    await remindGearHolders(Date.now()).catch(logFailure("Gear reminders failed", {}));
    await autoCompletePastClimbs().catch(logFailure("Auto-complete failed", {}));
    await hideFinishedPayTo().catch(logFailure("Hiding finished climbs' GCash failed", {}));
    // Switch: .env.<project> beside package.json. Bell notices only until EMAILS_ENABLED is on too.
    if (process.env.REMINDERS_ENABLED !== "true") {
      logger.info("[sendReminderNotifications] skipped: REMINDERS_ENABLED is off");
      return;
    }
    const regsSnap = await db.collection("registrations").where("status", "in", ["pending", "confirmed"]).get();
    const regs = regsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const climbIds = [...new Set(regs.map((r) => r.climbId).filter(Boolean))];
    const context = await loadClimbs(climbIds);
    const { climbs, climbPrivates } = context;
    await syncParticipantLists(regs, climbIds, climbPrivates);

    const now = Date.now();
    const counts = { paymentReminders: 0, upcomingReminders: 0, thankYouEmails: 0, feedbackNotifications: 0 };
    for (const reg of regs) await remindRegistrant(reg, context, now, counts);
    const officerSummariesSent = await sendOfficerSummaries(regs, climbIds, climbs, now);
    await sendThankYous(regs, climbIds, climbs, now, counts);
    const closeouts = await remindOpenClimbCloseouts(now).catch(logFailure("Closeout reminders failed", {}));

    logger.info("[sendReminderNotifications] Done", {
      totalRegs: regs.length, ...counts, pricingFailures: context.pricingFailures.size, officerSummariesSent, closeouts,
    });
  },
);
