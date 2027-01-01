// Firestore + Storage security rules (src/backend/firebase), run on the emulators (needs Java): npm run test:rules.
// Ported from mms-open-climbs; Quality Gates runs it.
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import "firebase/compat/storage";
import { readFileSync } from "node:fs";

const rules = (f) => readFileSync(new URL(`../../src/backend/firebase/${f}`, import.meta.url), "utf8");

const FV = firebase.firestore.FieldValue;
const TS = firebase.firestore.Timestamp;
const env = await initializeTestEnvironment({
  projectId: "demo-rules",
  // Hosts/ports come from the env vars `firebase emulators:exec` sets.
  firestore: { rules: rules("firestore.rules") },
  storage: { rules: rules("storage.rules") },
});

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ok   " + name); }
  catch (e) { fail++; console.log("  FAIL " + name + " :: " + String(e.message || e).slice(0, 200)); }
}

const ts = TS.fromMillis(1_700_000_000_000);
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await db.doc("users/admin").set({ role: "admin" });
    await db.doc("users/admin2").set({ role: "admin" });
    await db.doc("releaseNoteEmailJobs/j1").set({ releaseNoteId: "rn1", status: "sending" });
    await db.doc("users/m1").set({ role: "member" });
    await db.doc("users/m2").set({ role: "member" });
    await db.doc("users/bot1").set({ role: "member", groups: ["bot"] });
    await db.doc("users/exec1").set({ role: "member", groups: ["execom"] });
    await db.doc("users/tcom1").set({ role: "member", groups: ["tcom"] });
    await db.doc("users/con1").set({ role: "contributor" });
    await db.doc("users/plain1").set({ role: "member" });
    await db.doc("users/tcom2").set({ role: "member", groups: ["tcom"] });
    await db.doc("climbs/c1").set({ status: "open", title: "Pulag", rosterId: "2026-01-01-pulag" });
    await db.doc("eventRosterOwners/2026-01-01-pulag").set({ entryId: "", climbId: "c1" });
    await db.doc("climbs/train1").set({ status: "open", title: "BMCM training climb", type: "training", rosterId: "2026-01-02-m--training" });
    await db.doc("eventRosterOwners/2026-01-02-m--training").set({ entryId: "", climbId: "train1" });
    await db.doc("climbInternal/c1").set({ registeredUserIds: ["m1"], officerEmails: [{ email: "o@x.com" }] });
    await db.doc("climbPrivate/c1").set({ resources: [] });
    await db.doc("climbCloseouts/c1").set({ climbId: "c1", status: "submitted", review: { status: "pending" } });
    await db.doc("climbCloseouts/train1").set({ climbId: "train1", status: "submitted", review: { status: "pending" } });
    // c2: not yet migrated — roster still only on the climb doc.
    await db.doc("climbs/c2").set({ status: "open", title: "Apo", registeredUserIds: ["m2"] });
    await db.doc("climbPrivate/c2").set({ resources: [] });
    await db.doc("registrations/r_unpaid").set({ userId: "m1", climbId: "c1", status: "pending", paymentStatus: "unpaid", amountPaid: null, payments: [], waiverSigned: false });
    await db.doc("registrations/r_hist").set({ userId: "m1", climbId: "c1", status: "confirmed", paymentStatus: "verified", amountPaid: 500,
      payments: [{ amount: 500, proofs: [], submittedAt: ts, status: "verified", reviewedBy: "A" }] });
    await db.doc("registrations/r_legacy").set({ userId: "m1", climbId: "c1", status: "confirmed", paymentStatus: "verified", amountPaid: 300, paymentProofs: [{ url: "u" }] });
  });
}

const m1 = () => env.authenticatedContext("m1", { email: "m1@x.com" }).firestore();
const m2 = () => env.authenticatedContext("m2", { email: "m2@x.com" }).firestore();
const admin = () => env.authenticatedContext("admin", { email: "a@x.com", admin: true }).firestore();
const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@x.com` }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const baseReg = { userId: "m1", climbId: "c1", email: "m1@x.com", name: "Juan", status: "pending", memberType: "joiner",
  waiverSigned: true, waiverSignedName: "Juan Cruz", paymentStatus: "unpaid", amountPaid: null, payments: [], paymentProofs: [] };
const newPay = (amount, extra = {}) => ({ amount, proofs: [{ url: "p" }], submittedAt: TS.now(), status: "submitted", ...extra });
const ok = (name, fn) => t(name, () => assertSucceeds(fn()));
const no = (name, fn) => t(name, () => assertFails(fn()));

function claimedRegistration(db, data, id) {
  const batch = db.batch();
  batch.set(db.doc(`registrationClaims/${data.userId}/climbs/${data.climbId}`), { registrationId: id });
  batch.set(db.doc(`registrations/${id}`), data);
  return batch.commit();
}

async function registrationForRuleTest(db, data) {
  const id = db.collection("registrations").doc().id;
  if (!data.userId) return db.doc(`registrations/${id}`).set(data);
  await claimedRegistration(db, data, id);
  await env.withSecurityRulesDisabled((c) => c.firestore().doc(`registrationClaims/${data.userId}/climbs/${data.climbId}`).delete());
}

console.log("Firestore: unique account registrations");
await seed();
await ok("member registers with an atomic claim", () => claimedRegistration(m1(), baseReg, "first-unique"));
await no("member cannot create another registration for the same climb", () => claimedRegistration(m1(), baseReg, "second-unique"));
await no("member cannot price their own registration as staff", () => m1().doc("registrations/staff-forged").set({ ...baseReg, staffRole: "speaker" }));
await no("member cannot bypass a claim using a new document ID", () => m1().doc("registrations/bypass-unique").set(baseReg));
await no("admin cannot create another account registration without a claim", () => admin().doc("registrations/admin-bypass").set(baseReg));
await no("admin cannot move a registration to another climb even when moving its claim", () => {
  const db = admin(), batch = db.batch();
  batch.delete(db.doc("registrationClaims/m1/climbs/c1"));
  batch.set(db.doc("registrationClaims/m1/climbs/c2"), { registrationId: "first-unique" });
  batch.update(db.doc("registrations/first-unique"), { climbId: "c2" });
  return batch.commit();
});
await ok("admin can cancel an account registration", () => admin().doc("registrations/first-unique").update({ status: "cancelled" }));
await no("cancellation does not free an existing registration claim", () => claimedRegistration(m1(), baseReg, "after-cancellation"));
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/duplicate-legacy").set(baseReg));
await ok("admin can remove an unclaimed duplicate without deleting the valid claim", () => admin().doc("registrations/duplicate-legacy").delete());
await no("admin cannot reassign a registration without moving its claim", () => admin().doc("registrations/first-unique").update({ userId: "m2" }));
await ok("admin can reassign a registration with atomic claims", () => {
  const db = admin(), batch = db.batch();
  batch.delete(db.doc("registrationClaims/m1/climbs/c1"));
  batch.set(db.doc("registrationClaims/m2/climbs/c1"), { registrationId: "first-unique" });
  batch.update(db.doc("registrations/first-unique"), { userId: "m2" });
  return batch.commit();
});
await no("admin cannot discard a claim for a live registration", () => admin().doc("registrationClaims/m2/climbs/c1").delete());
await ok("admin deletes a linked registration and claim together", () => {
  const db = admin(), batch = db.batch();
  batch.delete(db.doc("registrations/first-unique"));
  batch.delete(db.doc("registrationClaims/m2/climbs/c1"));
  return batch.commit();
});
await t("concurrent registrations produce exactly one claim", async () => {
  const attempts = await Promise.allSettled([
    claimedRegistration(m1(), baseReg, "concurrent-one"),
    claimedRegistration(m1(), baseReg, "concurrent-two"),
  ]);
  if (attempts.filter((attempt) => attempt.status === "fulfilled").length !== 1) throw new Error("Expected exactly one successful registration.");
});
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/walk-in-link").set({ ...baseReg, userId: null }));
await no("admin cannot move an unlinked walk-in to another climb", () => admin().doc("registrations/walk-in-link").update({ climbId: "c2" }));
await ok("admin links an unclaimed walk-in atomically", () => {
  const db = admin(), batch = db.batch();
  batch.set(db.doc("registrationClaims/m2/climbs/c1"), { registrationId: "walk-in-link" });
  batch.update(db.doc("registrations/walk-in-link"), { userId: "m2" });
  return batch.commit();
});

console.log("Firestore: thank-you delivery holds");
await seed();
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/held-delivery").set({
  ...baseReg, userId: null, status: "confirmed", thankYouEmailAttemptAt: ts,
}));
await no("admin cannot forge a delivery marker on creation", () => registrationForRuleTest(admin(), {
  ...baseReg, userId: null, thankYouEmailSentAt: ts,
}));
await no("admin cannot clear an uncertain delivery attempt", () => admin().doc("registrations/held-delivery").update({ thankYouEmailAttemptAt: FV.delete() }));
await no("admin cannot change the held recipient", () => admin().doc("registrations/held-delivery").update({ email: "other@x.com" }));
await no("admin cannot change the held recipient name", () => admin().doc("registrations/held-delivery").update({ name: "Other" }));
await no("admin cannot change a held registration status", () => admin().doc("registrations/held-delivery").update({ status: "cancelled" }));
await no("admin cannot change held attendance", () => admin().doc("registrations/held-delivery").update({ noShow: true }));
await no("admin cannot delete a held delivery", () => admin().doc("registrations/held-delivery").delete());
await ok("admin can update unrelated details during a delivery hold", () => admin().doc("registrations/held-delivery").update({ adminNotes: "Review" }));
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/held-delivery").update({ thankYouEmailAttemptAt: FV.delete(), thankYouEmailSentAt: ts }));
await ok("admin can correct the recipient after delivery completes", () => admin().doc("registrations/held-delivery").update({ email: "other@x.com" }));

console.log("Firestore: registration create");
await seed();
await env.withSecurityRulesDisabled(async (c) => c.firestore().doc("profileCorrections/m1").set({ changes: { email: "private@example.test" } }));
await no("admin cannot read a profile correction journal", () => admin().doc("profileCorrections/m1").get());
await no("member cannot read a profile correction journal", () => m1().doc("profileCorrections/m1").get());
await no("admin cannot change a profile correction journal", () => admin().doc("profileCorrections/m1").delete());
await no("admin cannot change sign-in fields during a correction", () => admin().doc("users/m1").update({ displayName: "Other Name" }));
await no("member cannot change sign-in fields during a correction", () => m1().doc("users/m1").update({ email: "other@example.test" }));
await no("admin cannot delete the account document during a correction", () => admin().doc("users/m1").delete());
await no("member cannot create competing saved names during a correction", () => m1().doc("memberDetails/m1").set({ fullName: "Other Name" }));
await no("admin cannot create competing task owner names during a correction", () => admin().doc("groupMembers/m1").set({ name: "Other Name", groups: ["tcom"] }));
await env.withSecurityRulesDisabled(async (c) => {
  await c.firestore().doc("profileCorrections/m2").set({ stage: "prepared" });
  await c.firestore().doc("memberDetails/m2").set({ fullName: "Existing Name" });
  await c.firestore().doc("groupMembers/m2").set({ name: "Existing Name", groups: ["tcom"] });
});
await no("member cannot change a saved name during a correction", () => m2().doc("memberDetails/m2").update({ fullName: "Other Name" }));
await ok("member can update unrelated details during a correction", () => m2().doc("memberDetails/m2").update({ nickname: "Nickname" }));
await no("admin cannot change a task owner during a correction", () => admin().doc("groupMembers/m2").update({ name: "Other Name" }));
await ok("member creates unpaid registration", () => registrationForRuleTest(m1(), baseReg));
await no("an unverified account cannot claim the MMS member fee", () => registrationForRuleTest(m1(), { ...baseReg, memberType: "member" }));
await no("an account with no membership type cannot register for a training climb", () => registrationForRuleTest(m1(), { ...baseReg, climbId: "train1" }));
await ok("admin can still change membership during a correction", () => admin().doc("users/m1").update({ accountType: "member", membershipStage: "trainee", memberSince: 2026 }));
await ok("admin marks m1 an MMS member", () => admin().doc("users/m1").update({ accountType: "member", membershipStage: "trainee", memberSince: 2026 }));
await ok("admin sets a nickname", () => admin().doc("users/m1").update({ nickname: "Bebs" }));
await ok("member sets their own nickname", () => m1().doc("users/m1").update({ nickname: "Bebz" }));
await no("nickname longer than 60 is refused", () => admin().doc("users/m1").update({ nickname: "x".repeat(61) }));
await no("nickname must be text", () => admin().doc("users/m1").update({ nickname: 5 }));
await ok("a verified MMS member can register at the member fee", () => registrationForRuleTest(m1(), { ...baseReg, memberType: "member" }));
await no("new enrolment waits for an approved Training intake mapping", () => registrationForRuleTest(m1(), { ...baseReg, climbId: "train1", memberType: "member" }));
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("climbs/train1").update({ trainingIntake: { course: "bmcm" } });
  await db.doc("trainingClimbFees/train1").set({ fees: [] });
});
await ok("an MMS member registers for a confirmed BMCM intake without BMC Proper attendance", () => registrationForRuleTest(m1(), { ...baseReg, climbId: "train1", memberType: "member" }));
await ok("admin adds a trainee to a confirmed BMCM intake", () => registrationForRuleTest(admin(), { ...baseReg, userId: "m2", climbId: "train1" }));
await ok("member creates with one submitted payment", () => registrationForRuleTest(m1(), { ...baseReg, paymentStatus: "submitted", amountPaid: 800, payments: [newPay(800)] }));
// Full doc the new site's form writes (src/frontend/data/registration.ts buildRegistrationDoc).
await ok("site form registration", () => registrationForRuleTest(m1(), {
  ...baseReg, climbTitle: "Mt. X", climbDate: "Nov 20", climbLocation: "Benguet", mobile: "0917", dateOfBirth: "", address: "",
  emergencyContact: { name: "B", mobile: "0918", relationship: "Sister" }, medicalConditions: "", experienceLevel: "beginner",
  privacyConsentAt: FV.serverTimestamp(), privacyNoticeVersion: "2026-10-18", waiverSignedAt: FV.serverTimestamp(), paymentSubmittedAt: null,
  feeBreakdown: [{ label: "Guide", amount: "1500", optional: false, selected: true }], createdAt: FV.serverTimestamp(),
}));
await no("reject status confirmed", () => registrationForRuleTest(m1(), { ...baseReg, status: "confirmed" }));
await no("reject forged thank-you email marker", () => registrationForRuleTest(m1(), { ...baseReg, thankYouEmailSentAt: FV.serverTimestamp() }));
await no("reject forged thank-you attempt marker", () => registrationForRuleTest(m1(), { ...baseReg, thankYouEmailAttemptAt: FV.serverTimestamp() }));
await no("reject forged feedback notification marker", () => registrationForRuleTest(m1(), { ...baseReg, thankYouFeedbackSentAt: FV.serverTimestamp() }));
await no("reject paymentStatus verified", () => registrationForRuleTest(m1(), { ...baseReg, paymentStatus: "verified" }));
await no("reject someone else's email", () => registrationForRuleTest(m1(), { ...baseReg, email: "victim@x.com" }));
await no("reject pre-verified payment entry", () => registrationForRuleTest(m1(), { ...baseReg, paymentStatus: "submitted", amountPaid: 800, payments: [newPay(800, { status: "verified" })] }));
await no("reject amountPaid above payment", () => registrationForRuleTest(m1(), { ...baseReg, paymentStatus: "submitted", amountPaid: 9000, payments: [newPay(800)] }));
await no("reject bad memberType", () => registrationForRuleTest(m1(), { ...baseReg, memberType: "vip" }));
await ok("member registers with guests", () => registrationForRuleTest(m1(), { ...baseReg, guests: [{ name: "Mia", dateOfBirth: "2018-01-01", relationship: "Daughter" }] }));
await no("more than 10 guests denied", () => registrationForRuleTest(m1(), { ...baseReg, guests: Array.from({ length: 11 }, () => ({ name: "G" })) }));
await no("reject registering as another user", () => registrationForRuleTest(m2(), { ...baseReg }));
await ok("admin creates walk-in", () => registrationForRuleTest(admin(), { ...baseReg, userId: null, email: "walkin@x.com", status: "confirmed" }));

console.log("Firestore: TCom manages Training records (ADR 0020)");
await seed();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("climbs/train1").update({ trainingIntake: { course: "bmcm" } });
  await db.doc("trainingClimbFees/train1").set({ fees: [] });
  await db.doc("registrations/t_reg").set({ ...baseReg, climbId: "train1", paymentStatus: "submitted" });
  await db.doc("climbExpenses/train1").set({ items: [] });
  await db.doc("climbPrivate/train1").set({ resources: [] });
});
const tc = () => as("tcom1");
await ok("TCom reads a training's registrations", () => tc().collection("registrations").where("climbId", "==", "train1").get());
await no("TCom can't read a climb's registrations", () => tc().collection("registrations").where("climbId", "==", "c1").get());
await ok("TCom verifies a training payment", () => tc().doc("registrations/t_reg").update({ paymentStatus: "verified" }));
await no("TCom can't move a registration to a climb", () => tc().doc("registrations/t_reg").update({ climbId: "c1" }));
await no("TCom can't touch a climb registration", () => tc().doc("registrations/r_unpaid").update({ status: "confirmed" }));
await ok("TCom adds a walk-in trainee", () => registrationForRuleTest(tc(), { ...baseReg, userId: "m2", climbId: "train1", status: "confirmed" }));
await no("TCom can't add someone to a climb", () => registrationForRuleTest(tc(), { ...baseReg, userId: "m2", climbId: "c1" }));
await no("TCom can't delete a registration", () => tc().doc("registrations/t_reg").delete());
await ok("TCom records training expenses", () => tc().doc("climbExpenses/train1").set({ items: [{ label: "Venue", amount: 1500, session: "Session 1" }] }));
await no("TCom can't read climb expenses", () => tc().doc("climbExpenses/c1").get());
await env.withSecurityRulesDisabled(async (c) => {
  await c.firestore().doc("contentEntries/outing").set({ page: "calendar", status: "published", data: { kind: "outreach" } });
  await c.firestore().doc("contentEntries/article").set({ page: "media", status: "published", data: {} });
});
const eventCosts = (extra = {}) => ({ items: [{ label: "Venue", amount: 1500 }], updatedAt: FV.serverTimestamp(), ...extra });
for (const uid of ["bot1", "exec1", "tcom1", "admin"]) {
  await ok(`${uid} records an event's expenses`, () => as(uid).doc("eventExpenses/outing").set(eventCosts(), { merge: true }));
  await ok(`${uid} reads an event's expenses`, () => as(uid).doc("eventExpenses/outing").get());
}
for (const uid of ["m1", "con1"]) {
  await no(`${uid} can't read an event's expenses`, () => as(uid).doc("eventExpenses/outing").get());
  await no(`${uid} can't write an event's expenses`, () => as(uid).doc("eventExpenses/outing").set(eventCosts()));
}
await no("signed-out visitor can't read an event's expenses", () => anon().doc("eventExpenses/outing").get());
await no("expenses need a calendar entry", () => as("bot1").doc("eventExpenses/article").set(eventCosts()));
await no("expenses need an existing entry", () => as("bot1").doc("eventExpenses/missing").set(eventCosts()));
await no("event expenses take no other fields", () => as("bot1").doc("eventExpenses/outing").set(eventCosts({ note: "x" })));
await no("event expenses are capped at 200 lines", () => as("bot1").doc("eventExpenses/outing").set(eventCosts({ items: Array.from({ length: 201 }, () => ({ label: "x", amount: 1 })) })));
await no("event expenses can't be deleted", () => as("bot1").doc("eventExpenses/outing").delete());
await ok("TCom edits training meetings", () => tc().doc("climbPrivate/train1").set({ resources: [] }, { merge: true }));
await no("TCom can't edit climb meetings", () => tc().doc("climbPrivate/c1").set({ resources: [] }, { merge: true }));
const trainingSchedule = { fees: [{ label: "Course", amount: "3500", session: "Session 1", traineesOnly: true }] };
await ok("TCom edits a Training record's private fees", () => tc().doc("trainingClimbFees/train1").set(trainingSchedule));
await no("old clients cannot restore public Training fees", () => tc().doc("climbs/train1").update(trainingSchedule));
await no("signed-out visitor cannot read a private Training schedule", () => anon().doc("trainingClimbFees/train1").get());
await ok("public Training plan is still readable without fee fields", async () => {
  const plan = await anon().doc("climbs/train1").get();
  if (!plan.exists || "fees" in plan.data()) throw new Error("Training plan exposes private fees");
});
await ok("admin verifies two MMS member accounts", () => {
  const db = admin(), batch = db.batch();
  for (const uid of ["m1", "m2"]) batch.update(db.doc(`users/${uid}`), { accountType: "member" });
  return batch.commit();
});
await ok("an eligible MMS member can price a confirmed BMCM intake before enrolment", () => m2().doc("trainingClimbFees/train1").get());
await ok("a verified enrolment has an account-specific registration claim", () => claimedRegistration(admin(), {
  ...baseReg, climbId: "train1", memberType: "member", status: "confirmed",
}, "training-enrolment"));
await ok("admin closes enrolments but preserves existing access", () => admin().doc("climbs/train1").update({ status: "closed" }));
await no("membership alone does not open a Training schedule without an eligible intake", () => m2().doc("trainingClimbFees/train1").get());
await ok("an enrolled trainee can read the current fee schedule", () => m1().doc("trainingClimbFees/train1").get());
await ok("a managed trainee can still see fees after a change in membership classification", async () => {
  await admin().doc("users/m1").update({ accountType: "guest" });
  await m1().doc("trainingClimbFees/train1").get();
});
await no("trainees cannot list Training schedules", () => m1().collection("trainingClimbFees").get());
await no("an enrolled trainee cannot edit Training fees", () => m1().doc("trainingClimbFees/train1").set({ fees: [] }));
await ok("an officer cancels the enrolment", () => admin().doc("registrations/training-enrolment").update({ status: "cancelled" }));
await no("a cancelled enrolment no longer grants current schedule access", () => m1().doc("trainingClimbFees/train1").get());
await ok("the former trainee still reads their own payment record", () => m1().doc("registrations/training-enrolment").get());
await no("an admin cannot delete a schedule under an existing Training record", () => admin().doc("trainingClimbFees/train1").delete());
await no("a manager cannot create a private schedule on an Open Climb", () => admin().doc("trainingClimbFees/c1").set(trainingSchedule));
await no("TCom can't turn a Training record into a climb", () => tc().doc("climbs/train1").update({ type: "minor" }));
await no("TCom can't edit a climb", () => tc().doc("climbs/c1").update({ title: "x" }));
await no("TCom can't create a climb record", () => tc().doc("climbs/new1").set({ title: "x", type: "training" }));
await ok("TCom logs its own registration change", () => tc().collection("auditLog").add({ actorUid: "tcom1", action: "payment verified", targetType: "registration", targetId: "t_reg", createdAt: FV.serverTimestamp() }));
await no("TCom can't log as someone else", () => tc().collection("auditLog").add({ actorUid: "admin", action: "x", targetType: "registration", targetId: "t_reg" }));
await no("a member without TCom can't read a training's registrations", () => m2().collection("registrations").where("climbId", "==", "train1").get());

console.log("Firestore: Training intake uses verified BMC Proper attendance");
await seed();
const properRoster = "2026-01-05-m--event--proper";
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore(), batch = db.batch();
  for (const uid of ["m1", "m2"]) batch.update(db.doc(`users/${uid}`), { accountType: "member" });
  batch.set(db.doc("contentEntries/proper"), { page: "calendar", status: "published", data: { kind: "training", course: "bmcm", bmcProper: "1", rosterId: properRoster } });
  batch.set(db.doc(`eventRosterOwners/${properRoster}`), { entryId: "proper" });
  batch.set(db.doc(`eventParticipants/${properRoster}__m1`), { eventId: properRoster, uid: "m1", name: "Trainee", attended: true });
  batch.set(db.doc(`eventParticipants/${properRoster}__m2`), { eventId: properRoster, uid: "m2", name: "Trainee", attended: false });
  batch.set(db.doc("trainingClimbFees/train1"), trainingSchedule);
  return batch.commit();
});
const laterIntake = { trainingIntake: { course: "later", bmcProperEntryId: "proper" } };
const laterReg = { ...baseReg, climbId: "train1", memberType: "member" };
await no("contributor cannot select the course prerequisite", () => as("con1").doc("climbs/train1").update(laterIntake));
await ok("TCom configures the explicitly verified source session", () => tc().doc("climbs/train1").update(laterIntake));
await ok("contributor saves other fields with the intake unchanged", () => as("con1").doc("climbs/train1").set({ ...laterIntake, title: "Renamed" }, { merge: true }));
await ok("TCom switches a later course to BMCM and drops its session", () => tc().doc("climbs/train1").set({ trainingIntake: { course: "bmcm", bmcProperEntryId: FV.delete() } }, { merge: true }));
await ok("contributor saves a BMCM intake the form resends", () => as("con1").doc("climbs/train1").set({ trainingIntake: { course: "bmcm", bmcProperEntryId: FV.delete() } }, { merge: true }));
await no("contributor cannot clear the intake", () => as("con1").doc("climbs/train1").set({ trainingIntake: FV.delete() }, { merge: true }));
await ok("a climb without an intake saves with the clear marker", () => admin().doc("climbs/c1").set({ trainingIntake: FV.delete() }, { merge: true }));
await ok("TCom sets the later course again", () => tc().doc("climbs/train1").set(laterIntake, { merge: true }));
await ok("verified attendee reads fees before enrolling", () => m1().doc("trainingClimbFees/train1").get());
await no("roster presence without verified attendance does not grant fees", () => m2().doc("trainingClimbFees/train1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc(`eventParticipants/${properRoster}__m2`).update({ uid: "m1", attended: true }));
await no("a mismatched legacy participant does not grant fees by document ID alone", () => m2().doc("trainingClimbFees/train1").get());
await no("TCom cannot enrol an account without verified attendance", () => registrationForRuleTest(tc(), { ...laterReg, userId: "m2", status: "confirmed" }));
await no("an admin cannot create an unlinked later-course walk-in", () => registrationForRuleTest(admin(), { ...laterReg, userId: null, status: "confirmed" }));
const secondTrainingRoster = "2026-01-09-m--climb--train2";
const secondTraining = (attachSchedule, publicFees = {}) => {
  const db = admin(), batch = db.batch();
  batch.set(db.doc("climbs/train2"), { type: "training", status: "open", rosterId: secondTrainingRoster, ...laterIntake, ...publicFees });
  batch.set(db.doc(`eventRosterOwners/${secondTrainingRoster}`), { entryId: "", climbId: "train2" });
  if (attachSchedule) batch.set(db.doc("trainingClimbFees/train2"), { fees: [] });
  return batch.commit();
};
await no("creating a Training plan without a schedule is rejected", () => secondTraining(false));
await no("creating a Training plan with public fee fields is rejected", () => secondTraining(true, trainingSchedule));
await ok("admin creates a Training plan, roster and explicit empty schedule together", () => secondTraining(true));
await ok("verified attendee can read the second intake's empty schedule too", () => m1().doc("trainingClimbFees/train2").get());
await ok("account-linked attendance authorizes a new later-course enrolment", () => claimedRegistration(m1(), laterReg, "later-course"));
await ok("TCom revokes incorrect attendance", () => tc().doc(`eventParticipants/${properRoster}__m1`).update({ attended: false, updatedAt: FV.serverTimestamp() }));
await no("revoking attendance removes pre-enrolment access on the second intake", () => m1().doc("trainingClimbFees/train2").get());
await no("the revoked attendee cannot create another enrolment", () => registrationForRuleTest(m1(), { ...laterReg, climbId: "train2" }));
await ok("revocation does not prevent updating the existing registration", () => m1().doc("registrations/later-course").update({ mobile: "09170000000" }));
const deleteSecondTraining = (removeSchedule) => {
  const db = admin(), batch = db.batch();
  batch.update(db.doc(`eventRosterOwners/${secondTrainingRoster}`), { retired: true });
  batch.delete(db.doc("climbs/train2"));
  if (removeSchedule) batch.delete(db.doc("trainingClimbFees/train2"));
  return batch.commit();
};
await no("deleting a Training record cannot strand its schedule", () => deleteSecondTraining(false));
await ok("admin deletes a Training record and schedule and retires the roster together", () => deleteSecondTraining(true));

console.log("Firestore: download my data reads only your own records");
await seed();
await env.withSecurityRulesDisabled((c) => c.firestore().doc("users/m1").update({ accountType: "member" }));
for (const [name, field] of [["registrations", "userId"], ["merchOrders", "userId"], ["feedback", "userId"], ["notifications", "userId"], ["eventRsvps", "uid"], ["eventParticipants", "uid"], ["eventStaffAttendance", "uid"]]) {
  await ok(`a member lists their own ${name}`, () => m1().collection(name).where(field, "==", "m1").get());
}
for (const name of ["registrations", "merchOrders", "feedback", "notifications"]) {
  await no(`a member can't list someone else's ${name}`, () => m1().collection(name).where("userId", "==", "m2").get());
}

console.log("Firestore: payment history updates");
await seed();
await ok("first payment on unpaid (amountPaid null)", () => m1().doc("registrations/r_unpaid").update({ payments: FV.arrayUnion(newPay(200)), amountPaid: 200, paymentStatus: "submitted", paymentSubmittedAt: FV.serverTimestamp(), verifiedAt: null, verifiedBy: null }));
await seed();
await ok("append on history", () => m1().doc("registrations/r_hist").update({ payments: FV.arrayUnion(newPay(200)), amountPaid: 700, paymentStatus: "submitted", verifiedAt: null, verifiedBy: null }));
await seed();
await no("reject forged verified entry", () => m1().doc("registrations/r_hist").update({ payments: FV.arrayUnion(newPay(200, { status: "verified" })), amountPaid: 700 }));
await no("reject rewriting accepted amount", () => m1().doc("registrations/r_hist").update({ payments: [{ amount: 5000, proofs: [], submittedAt: ts, status: "verified", reviewedBy: "A" }], amountPaid: 5000 }));
await no("reject inflated amountPaid", () => m1().doc("registrations/r_hist").update({ payments: FV.arrayUnion(newPay(200)), amountPaid: 5000 }));
await no("reject amountPaid alone", () => m1().doc("registrations/r_hist").update({ amountPaid: 5000 }));
await no("reject two entries at once", () => m1().doc("registrations/r_hist").update({ payments: FV.arrayUnion(newPay(1), newPay(2)), amountPaid: 503 }));
await no("reject self-verify status", () => m1().doc("registrations/r_unpaid").update({ paymentStatus: "verified" }));
await ok("legacy registration migrates on first new payment", () => m1().doc("registrations/r_legacy").update({ payments: [{ amount: 300, proofs: [{ url: "u" }], submittedAt: null, status: "verified" }, newPay(100)], amountPaid: 400, paymentStatus: "submitted" }));
await seed();
await no("reject legacy migration that inflates", () => m1().doc("registrations/r_legacy").update({ payments: [{ amount: 900, proofs: [], submittedAt: null, status: "verified" }, newPay(100)], amountPaid: 1000 }));
await ok("member uploads document", () => m1().doc("registrations/r_hist").update({ medicalCertUpload: { url: "x", fileName: "a.pdf" } }));
await no("member cannot mark their own document received offline", () => m1().doc("registrations/r_hist").update({ permitUpload: { receivedOffline: true, note: "trust me" } }));
await no("member cannot mark their own waiver received offline", () => m1().doc("registrations/r_hist").update({ waiverReceivedOffline: { note: "trust me" } }));
await ok("admin marks a document received offline", () => admin().doc("registrations/r_hist").update({ permitUpload: { receivedOffline: true, note: "Shown at the jump-off", markedBy: "Ada" } }));
await ok("admin marks a waiver received offline", () => admin().doc("registrations/r_hist").update({ waiverReceivedOffline: { note: "Paper waiver", markedBy: "Ada" } }));
await ok("member signs own waiver", () => m1().doc("registrations/r_unpaid").update({ waiverSigned: true, waiverSignedName: "Juan Cruz", waiverSignedAt: FV.serverTimestamp() }));
await ok("member updates own details", () => m1().doc("registrations/r_hist").update({ mobile: "0917" }));
await ok("member pledges a donation", () => m1().doc("registrations/r_hist").update({ donation: { cashPledge: 500, inKind: "10 notebooks" }, updatedAt: FV.serverTimestamp() }));
await ok("member pledges cash with their GCash payment", () => m1().doc("registrations/r_hist").update({ donation: { cashPledge: 300, inKind: "", payWithFees: true } }));
await ok("member pledges item quantities", () => m1().doc("registrations/r_hist").update({ donation: { cashPledge: null, inKind: "", payWithFees: false, itemPledges: [{ name: "Notebooks", qty: 10 }] } }));
await ok("member says how they get there", () => m1().doc("registrations/r_hist").update({ travel: "own", seatsOffered: 3, updatedAt: FV.serverTimestamp() }));
await no("unknown transport answer denied", () => m1().doc("registrations/r_hist").update({ travel: "helicopter" }));
await no("more seats than a car has denied", () => m1().doc("registrations/r_hist").update({ travel: "own", seatsOffered: 50 }));
await no("member cannot pick their own van", () => m1().doc("registrations/r_hist").update({ vanId: "v1" }));
await no("member cannot change someone else's transport", () => m2().doc("registrations/r_hist").update({ travel: "own" }));
await ok("admin assigns a van", () => admin().doc("registrations/r_hist").update({ vanId: "v1" }));
await ok("member registers with a transport answer", () => registrationForRuleTest(m1(), { ...baseReg, travel: "van", seatsOffered: 0 }));
await no("member cannot register already in a van", () => registrationForRuleTest(m1(), { ...baseReg, vanId: "v1" }));
await ok("member withdraws a pledge", () => m1().doc("registrations/r_hist").update({ donation: null }));
await no("member cannot record their own donation as received", () => m1().doc("registrations/r_hist").update({ donationReceived: { cash: 500, items: "", receivedBy: "me" } }));
await no("member cannot clear a no-show mark", () => m1().doc("registrations/r_hist").update({ noShow: false }));
await no("member cannot set a thank-you email marker", () => m1().doc("registrations/r_hist").update({ thankYouEmailSentAt: FV.serverTimestamp() }));
await no("member cannot set a thank-you attempt marker", () => m1().doc("registrations/r_hist").update({ thankYouEmailAttemptAt: FV.serverTimestamp() }));
await no("member cannot set a feedback notification marker", () => m1().doc("registrations/r_hist").update({ thankYouFeedbackSentAt: FV.serverTimestamp() }));
await no("pledge with extra fields denied", () => m1().doc("registrations/r_hist").update({ donation: { cashPledge: 500, received: true } }));
await no("negative cash pledge denied", () => m1().doc("registrations/r_hist").update({ donation: { cashPledge: -5, inKind: "" } }));
await ok("member registers with a pledge", () => registrationForRuleTest(m1(), { ...baseReg, donation: { cashPledge: 300, inKind: "" } }));
await no("member cannot register as already-received donor", () => registrationForRuleTest(m1(), { ...baseReg, donationReceived: { cash: 300 } }));
await ok("admin records a received donation", () => admin().doc("registrations/r_hist").update({ donationReceived: { cash: 500, items: "", receivedBy: "Lead" } }));
const cancelPatch = { status: "cancelled", cancelledByMember: true, cancellationReason: "You cancelled", cancelledAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp() };
await ok("member cancels their own registration", () => m1().doc("registrations/r_unpaid").update(cancelPatch));
await seed();
await no("member cannot cancel someone else's", () => m2().doc("registrations/r_unpaid").update(cancelPatch));
await no("member cannot reinstate themselves", async () => {
  await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/r_unpaid").update({ status: "cancelled" }));
  return m1().doc("registrations/r_unpaid").update({ status: "pending" });
});
await seed();
await no("member cannot self-confirm while 'cancelling'", () => m1().doc("registrations/r_unpaid").update({ ...cancelPatch, status: "confirmed" }));
await no("cancel cannot smuggle other fields", () => m1().doc("registrations/r_unpaid").update({ ...cancelPatch, paymentStatus: "verified" }));
await ok("admin edits payment", () => admin().doc("registrations/r_hist").update({ paymentStatus: "verified", amountPaid: 1 }));
await no("admin cannot write refunds directly; use the validated callable", () => admin().doc("registrations/r_hist").update({ refunds: [{ amount: 1 }] }));

console.log("Firestore: roster, private, feedback, analytics");
await seed();
await ok("ExeCom reads closeout reports for review", () => as("exec1").doc("climbCloseouts/c1").get());
await ok("ExeCom reads immutable closeout versions", () => as("exec1").doc("climbCloseouts/c1/versions/1").get());
await no("ExeCom cannot write a closeout directly", () => as("exec1").doc("climbCloseouts/c1").update({ review: { status: "approved" } }));
await no("ExeCom cannot write a closeout version directly", () => as("exec1").doc("climbCloseouts/c1/versions/1").set({ narrative: "Changed" }));
await no("TCom cannot read a training closeout", () => as("tcom1").doc("climbCloseouts/train1").get());
await no("TCom cannot read an Open Climb closeout", () => as("tcom1").doc("climbCloseouts/c1").get());
await no("TCom cannot read an Open Climb closeout version", () => as("tcom1").doc("climbCloseouts/c1/versions/1").get());
await ok("climb contributor reads an Open Climb closeout", () => as("con1").doc("climbCloseouts/c1").get());
await ok("climb contributor can check whether an Open Climb report exists before filing", () => as("con1").doc("climbCloseouts/c2").get());
await no("climb contributor cannot read a report for a training climb", () => as("con1").doc("climbCloseouts/train1").get());
await no("climb contributor cannot list the ExeCom queue", () => as("con1").collection("climbCloseouts").get());
await no("member cannot read a closeout report", () => m1().doc("climbCloseouts/c1").get());
await no("member cannot read closeout versions", () => m1().doc("climbCloseouts/c1/versions/1").get());
await no("admin cannot write closeout state directly", () => admin().doc("climbCloseouts/c1").update({ status: "approved" }));
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("registrationClaims/m1/climbs/c1").set({ registrationId: "r_unpaid" });
  await db.doc("registrations/c2_m2").set({ userId: "m2", climbId: "c2", status: "confirmed" });
  await db.doc("registrationClaims/m2/climbs/c2").set({ registrationId: "c2_m2" });
});
await ok("registrant reads climbPrivate", () => m1().doc("climbPrivate/c1").get());
await no("non-registrant denied climbPrivate", () => m2().doc("climbPrivate/c1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("climbInternal/c1").update({ registeredUserIds: [] }));
await ok("active registration reads private data before roster trigger runs", () => m1().doc("climbPrivate/c1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("climbInternal/c1").update({ registeredUserIds: ["m1"] }));
await ok("registrant of a migrated legacy climb reads climbPrivate", () => m2().doc("climbPrivate/c2").get());
await no("non-registrant of a migrated legacy climb denied", () => m1().doc("climbPrivate/c2").get());
await no("member denied climbInternal", () => m1().doc("climbInternal/c1").get());
await ok("admin reads climbInternal", () => admin().doc("climbInternal/c1").get());
await ok("public still reads climbs", () => anon().doc("climbs/c1").get());
const fb = { climbId: "c1", climbTitle: "Pulag", userId: "m1", name: "Juan", rating: 5, comments: "great", createdAt: FV.serverTimestamp() };
await ok("registrant leaves feedback", () => m1().doc("feedback/c1_m1").set(fb));
await no("non-registrant feedback denied", () => m2().doc("feedback/c1_m2").set({ ...fb, userId: "m2" }));
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/r_unpaid").update({ status: "cancelled" }));
await no("cancelled registration immediately loses private access despite stale roster", () => m1().doc("climbPrivate/c1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/r_unpaid").update({ status: "waitlisted" }));
await no("waitlisted registration cannot read private climb data", () => m1().doc("climbPrivate/c1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/r_unpaid").update({ status: "confirmed", userId: "m2" }));
await no("reassigned registration cannot authorize its previous owner", () => m1().doc("climbPrivate/c1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrations/r_unpaid").delete());
await no("deleted registration cannot authorize a stale claim", () => m1().doc("climbPrivate/c1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrationClaims/m1/climbs/c1").delete());
await no("legacy roster without a claim cannot grant private access", () => m1().doc("climbPrivate/c1").get());
await seed();
await env.withSecurityRulesDisabled((c) => c.firestore().doc("registrationClaims/m1/climbs/c1").set({ registrationId: "r_unpaid" }));
await no("oversized feedback denied", () => m1().doc("feedback/c1_m1").set({ ...fb, comments: "x".repeat(3000) }));
const pv = { path: "/", climbId: null, userId: null, userRole: "guest", sessionId: "s", timestamp: FV.serverTimestamp() };
await ok("guest page view with expireAt", () => anon().collection("pageViews").add({ ...pv, expireAt: TS.fromMillis(Date.now() + 90 * 864e5) }));
await ok("guest page view without expireAt", () => anon().collection("pageViews").add(pv));
await no("page view expireAt 5y out denied", () => anon().collection("pageViews").add({ ...pv, expireAt: TS.fromMillis(Date.now() + 5 * 365 * 864e5) }));
await ok("failed request with expireAt", () => anon().collection("failedRequests").add({ type: "client", source: "x", message: "m", userId: null, createdAt: FV.serverTimestamp(), expireAt: TS.fromMillis(Date.now() + 90 * 864e5) }));
await no("member cannot self-promote", () => m1().doc("users/m1").update({ role: "admin" }));
await no("member cannot change their createdAt", () => m1().doc("users/m1").update({ createdAt: TS.now() }));
await no("admin cannot change a user's createdAt", () => admin().doc("users/m2").update({ createdAt: TS.now() }));
await no("new user cannot create a profile with canEmailMembers", () => env.authenticatedContext("m9").firestore().doc("users/m9").set({ role: "member", canEmailMembers: true }));
await ok("admin saves a climb's contacts", () => admin().doc("climbContacts/c1").set({ title: "Mt. Apo", contacts: [{ role: "Guide", name: "Ka Ben", mobile: "0917", notes: "" }], updatedAt: TS.now() }));
await no("an account with no membership type cannot read climb contacts", () => m1().doc("climbContacts/c1").get());
await no("guests cannot read climb contacts", () => anon().doc("climbContacts/c1").get());
await ok("admin publishes the members' leaderboards", () => admin().doc("memberBoards/current").set({ periods: { all: [] }, updatedAt: TS.now() }));
await ok("signed-in member reads the leaderboards", () => m1().doc("memberBoards/current").get());
await ok("admin publishes leaderboard profiles", () => admin().doc("memberBoards/current").set({ periods: { all: [] }, people: { a: { name: "A" } }, updatedAt: TS.now() }));
await no("leaderboard profiles are a map", () => admin().doc("memberBoards/current").set({ periods: {}, people: "x" }));
await no("leaderboards live in one doc", () => admin().doc("memberBoards/other").set({ periods: {} }));
await no("leaderboards take only known fields", () => admin().doc("memberBoards/current").set({ periods: {}, extra: 1 }));
await no("guests cannot read the leaderboards", () => anon().doc("memberBoards/current").get());
await ok("admin publishes a Sportfest year summary", () => admin().doc("sportfestLive/2026").set({ games: [], scores: [], updatedAt: TS.now() }));
await no("Sportfest summary takes only known fields", () => admin().doc("sportfestLive/2026").set({ games: [], scores: [], extra: 1 }));
await no("Sportfest summary id must be a year", () => admin().doc("sportfestLive/latest").set({ games: [], scores: [] }));
await no("guests cannot read the Sportfest summary", () => anon().doc("sportfestLive/2026").get());
await ok("admin keeps up to 300 reference contacts", () => admin().doc("climbContacts/directory").set({ title: "Contacts page", contacts: Array.from({ length: 300 }, (_, i) => ({ role: "Guide", name: `G${i}`, mobile: "", notes: "" })), updatedAt: TS.now() }));
await no("a climb's own contacts stay at 50", () => admin().doc("climbContacts/c3").set({ title: "X", contacts: Array.from({ length: 51 }, (_, i) => ({ role: "Guide", name: `G${i}`, mobile: "", notes: "" })) }));
await no("climb contacts take only known fields", () => admin().doc("climbContacts/c2").set({ title: "X", contacts: [], extra: 1 }));
await ok("new user creates a plain profile", () => env.authenticatedContext("m8").firestore().doc("users/m8").set({ role: "member" }));
await ok("admin sets a member's membership", () => admin().doc("users/m2").update({ accountType: "member", membershipStage: "probationary", memberSince: 2024 }));
await ok("admin marks a guest (no stage, no year)", () => admin().doc("users/m2").update({ accountType: "guest", membershipStage: "", memberSince: null }));
await no("a guest account cannot read climb contacts", () => as("m2").doc("climbContacts/c1").get());
await ok("admin sets m2 back to member", () => admin().doc("users/m2").update({ accountType: "member", membershipStage: "full", memberSince: 2015 }));
await ok("an MMS member reads climb contacts", () => as("m2").doc("climbContacts/c1").get());
await no("an MMS member cannot change climb contacts", () => as("m2").doc("climbContacts/c1").update({ title: "X" }));
await no("a guest has no membership stage", () => admin().doc("users/m2").update({ accountType: "guest", membershipStage: "full", memberSince: null }));
await no("membership stage must be a known one", () => admin().doc("users/m2").update({ accountType: "member", membershipStage: "honorary" }));
await no("member since can't be before 1994", () => admin().doc("users/m2").update({ accountType: "member", memberSince: 1980 }));
await ok("admin sets a membership number", () => admin().doc("users/m2").update({ memberNo: "15-000123" }));
await no("membership number must look like 24-000370", () => admin().doc("users/m2").update({ memberNo: "15123" }));
await no("a guest has no membership number", () => admin().doc("users/m2").update({ accountType: "guest", membershipStage: "", memberSince: null, memberNo: "15-000123" }));
await no("member cannot set their own membership", () => m1().doc("users/m1").update({ membershipStage: "full" }));
await no("member cannot set their own membership number", () => m1().doc("users/m1").update({ memberNo: "26-000001" }));
await no("new user cannot create a profile with a membership", () => env.authenticatedContext("m7").firestore().doc("users/m7").set({ role: "member", accountType: "member" }));
await no("member cannot grant themselves canEmailMembers", () => m1().doc("users/m1").update({ canEmailMembers: true }));
await no("admin cannot grant themselves canEmailMembers", () => admin().doc("users/admin").update({ canEmailMembers: true }));
await no("admin cannot grant canEmailMembers to another admin either", () => admin().doc("users/admin2").update({ canEmailMembers: true }));
await ok("admin still edits their own profile", () => admin().doc("users/admin").update({ displayName: "Ada" }));
const details = { mobile: "+63 917 000 0000", ecName: "Ana", ecMobile: "+63 918 000 0000", ecRelationship: "Sister", memberType: "joiner", experienceLevel: "beginner", medicalConditions: "None", updatedAt: FV.serverTimestamp() };
await ok("member saves their own details", () => m1().doc("memberDetails/m1").set(details));
await ok("member reads their own details", () => m1().doc("memberDetails/m1").get());
await ok("member marks their photo shared", () => m1().doc("memberDetails/m1").set({ hasPhoto: true, photoShared: true }, { merge: true }));
await no("photo shared flag is true or false", () => m1().doc("memberDetails/m1").set({ photoShared: "yes" }, { merge: true }));
await no("member cannot read another's details", () => m2().doc("memberDetails/m1").get());
await no("member cannot write another's details", () => m2().doc("memberDetails/m1").set(details));
await no("guest cannot read details", () => anon().doc("memberDetails/m1").get());
await ok("admin reads a member's details", () => admin().doc("memberDetails/m1").get());
await ok("admin fills in a member's details", () => admin().doc("memberDetails/m2").set(details));
await no("details reject unknown fields", () => m1().doc("memberDetails/m1").set({ ...details, role: "admin" }));
await no("details reject a made-up participant type", () => m1().doc("memberDetails/m1").set({ ...details, memberType: "vip" }));
await no("details reject oversized medical notes", () => m1().doc("memberDetails/m1").set({ ...details, medicalConditions: "x".repeat(2001) }));
await ok("member saves their batch and tribe", () => m1().doc("memberDetails/m1").set({ ...details, batch: "Pulag 1995", tribe: "aeta" }));
await no("details reject a made-up tribe", () => m1().doc("memberDetails/m1").set({ ...details, tribe: "vikings" }));
await no("details reject an oversized batch", () => m1().doc("memberDetails/m1").set({ ...details, batch: "x".repeat(81) }));
await no("member cannot delete their details record", () => m1().doc("memberDetails/m1").delete());
await ok("admin reads an email job", () => admin().doc("releaseNoteEmailJobs/j1").get());
await no("member cannot read an email job", () => m1().doc("releaseNoteEmailJobs/j1").get());
await no("admin cannot forge an email job", () => admin().collection("releaseNoteEmailJobs").add({ releaseNoteId: "rn1", status: "queued" }));
await no("admin cannot forge a note's email job", () => admin().collection("releaseNotes").add({ status: "draft", emailJob: { id: "fake", status: "done" } }));
await no("admin cannot read private failed-recipient records", () => admin().doc("releaseNoteEmailJobs/j1/failedRecipients/m1").get());
await env.withSecurityRulesDisabled((c) => c.firestore().doc("releaseNotes/sending").set({ status: "published", emailJob: { id: "j1", status: "sending" } }));
await no("admin cannot change a note's email job", () => admin().doc("releaseNotes/sending").update({ emailJob: FV.delete() }));
await no("admin cannot delete a note during delivery", () => admin().doc("releaseNotes/sending").delete());
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("releaseNoteEmailJobs/done").set({ status: "done", failed: 0, deliveryUncertain: false });
  await db.doc("releaseNotes/done").set({ status: "published", emailJob: { id: "done", status: "done" } });
  await db.doc("releaseNoteEmailJobs/partial").set({ status: "partial", failed: 1 });
  await db.doc("releaseNotes/partial").set({ status: "published", emailJob: { id: "partial", status: "partial" } });
});
await ok("admin can delete a note after complete delivery", () => admin().doc("releaseNotes/done").delete());
await no("admin cannot delete a note with failed recipients", () => admin().doc("releaseNotes/partial").delete());
await ok("admin deletes a release note", () => admin().doc("releaseNotes/rn-x").delete());
await ok("admin saves a note with its checkpoint repo", () => admin().collection("releaseNotes").add({ status: "published", sourceCommit: "abc1234", sourceRepo: "Oweeboi011/MMS-Official-Site" }));
await no("reject a checkpoint without its repo", () => admin().collection("releaseNotes").add({ status: "published", sourceCommit: "abc1234" }));
await env.withSecurityRulesDisabled((c) => c.firestore().doc("releaseNotes/legacy").set({ status: "draft", sourceCommit: "abc1234", title: "Old" }));
await ok("admin edits a legacy note without touching its checkpoint", () => admin().doc("releaseNotes/legacy").update({ title: "Fixed", status: "published" }));
await no("reject changing a checkpoint without its repo", () => admin().doc("releaseNotes/legacy").update({ sourceCommit: "def5678" }));
await ok("admin clears a bad checkpoint", () => admin().doc("releaseNotes/legacy").update({ sourceCommit: FV.delete() }));
await no("reject a branch name as checkpoint", () => admin().collection("releaseNotes").add({ status: "published", sourceCommit: "main", sourceRepo: "Oweeboi011/MMS-Official-Site" }));
await no("reject an empty checkpoint repo", () => admin().collection("releaseNotes").add({ status: "published", sourceCommit: "abc1234", sourceRepo: "" }));

console.log("Firestore: site content (announcements, officers, surveys, settings, stats)");
await seed();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("announcements/pub").set({ title: "T", summary: "S", category: "Organization", publishedAt: ts, published: true });
  await db.doc("announcements/draft").set({ title: "T", summary: "S", category: "Organization", publishedAt: ts, published: false });
  await db.doc("siteStats/public").set({ accounts: 1, climbers: 0, climbs: 0, climbsCompleted: 0 });
  await db.doc("mountains/apo").set({ name: "Mt. Apo", elevationM: 2954, rank: 1, provinces: "Davao del Sur" });
});
const ann = { title: "BMC open", summary: "Lectures in November.", category: "Training", publishedAt: ts, published: true };
await ok("guest reads a published announcement", () => anon().doc("announcements/pub").get());
await no("guest cannot read a draft", () => anon().doc("announcements/draft").get());
await ok("guest lists published announcements", () => anon().collection("announcements").where("published", "==", true).get());
await no("guest cannot list all announcements", () => anon().collection("announcements").get());
await ok("admin reads a draft", () => admin().doc("announcements/draft").get());
await ok("admin creates an announcement", () => admin().collection("announcements").add(ann));
await no("member cannot create an announcement", () => m1().collection("announcements").add(ann));
await no("reject unknown category", () => admin().collection("announcements").add({ ...ann, category: "Party" }));
await no("reject extra field", () => admin().collection("announcements").add({ ...ann, html: "<b>x</b>" }));
await no("reject oversized summary", () => admin().collection("announcements").add({ ...ann, summary: "x".repeat(2001) }));
await no("reject missing publishedAt", () => admin().collection("announcements").add({ title: "T", summary: "S", category: "Organization", published: true }));
const officer = { body: "execom", role: "President", name: "Juan Cruz", order: 1, current: true };
await ok("guest reads officers", () => anon().collection("officers").get());
await ok("admin adds an officer with term", () => admin().collection("officers").add({ ...officer, term: "2026-2027" }));
await no("member cannot add an officer", () => m1().collection("officers").add(officer));
await ok("admin adds an appointed officer (auditor, tribe rep)", () => admin().collection("officers").add({ ...officer, body: "appointed", role: "Financial Auditor" }));
await ok("admin adds a batch officer", () => admin().collection("officers").add({ ...officer, body: "batch", role: "Batch Coordinator (BC)", batch: "2025" }));
await no("reject an unknown body", () => admin().collection("officers").add({ ...officer, body: "secret" }));
await no("reject non-integer order", () => admin().collection("officers").add({ ...officer, order: "1" }));
await ok("admin adds an officer photo and batch", () => admin().collection("officers").add({ ...officer, photo: "https://example.com/a.jpg", batch: "BMC 2015" }));
await no("reject a non-https officer photo", () => admin().collection("officers").add({ ...officer, photo: "javascript:alert(1)" }));
await ok("admin adds a past president", () => admin().collection("officers").add({ ...officer, current: false, term: "2024-2026" }));
await no("reject unknown leadership body", () => admin().collection("officers").add({ ...officer, body: "fanclub" }));
await no("reject past officer without a term", () => admin().collection("officers").add({ ...officer, current: false }));
await no("reject officer without current flag", () => admin().collection("officers").add({ body: "bot", role: "Trustee", name: "A", order: 1 }));
const committee = { tag: "Climbs", title: "Climbs Committee", headTitle: "Head", headName: "Mikee Santos", description: "Plans the calendar.", order: 1 };
await ok("guest reads committees", () => anon().collection("committees").get());
await ok("admin adds a committee", () => admin().collection("committees").add(committee));
await ok("admin adds a committee with no head yet", () => admin().collection("committees").add({ ...committee, headName: "" }));
await no("member cannot add a committee", () => m1().collection("committees").add(committee));
await no("reject blank committee title", () => admin().collection("committees").add({ ...committee, title: " " }));
const survey = { title: "Joiner survey", description: "D", audience: "Everyone", status: "Open", formUrl: "https://forms.gle/x" };
await ok("admin adds a survey", () => admin().collection("surveys").add(survey));
await ok("admin adds a survey without a form yet", () => admin().collection("surveys").add({ title: "T", description: "D", audience: "Everyone", status: "Open" }));
await no("reject the old '#' placeholder form link", () => admin().collection("surveys").add({ ...survey, formUrl: "#" }));
await no("reject javascript: form link", () => admin().collection("surveys").add({ ...survey, formUrl: "javascript:alert(1)" }));
// eslint-disable-next-line sonarjs/no-clear-text-protocols -- asserts the rule rejects http
await no("reject plain http form link", () => admin().collection("surveys").add({ ...survey, formUrl: "http://forms.gle/x" }));
await no("member cannot add a survey", () => m1().collection("surveys").add(survey));
await ok("guest reads surveys", () => anon().collection("surveys").get());
await ok("guest reads site settings", () => anon().doc("siteSettings/site").get());
await ok("admin writes site settings", () => admin().doc("siteSettings/site").set({ previewNotice: "" }));
await ok("admin writes full site settings", () => admin().doc("siteSettings/site").set({ motto: "Once an MMS", socials: { facebook: "https://facebook.com/mms" }, tickerItems: ["Climb"], photoAlbumsUrl: "", updatedAt: FV.serverTimestamp() }));
await no("reject javascript: social link", () => admin().doc("siteSettings/site").set({ socials: { facebook: "javascript:alert(1)" } }));
await no("reject unknown social", () => admin().doc("siteSettings/site").set({ socials: { myspace: "https://x.com" } }));
await ok("admin writes headings", () => admin().doc("siteSettings/site").set({ headings: [{ block: "FAQ block", title: "Ask us." }] }));
await ok("admin writes 80 heading rows", () => admin().doc("siteSettings/site").set({ headings: Array.from({ length: 80 }, () => ({ block: "x" })) }));
await ok("admin sets the MMS payment QR", () => admin().doc("siteSettings/site").set({ gcashName: "MMS", gcashNumber: "0917", gcashQrUrl: "https://firebasestorage.googleapis.com/qr.png" }));
await no("reject a non-https MMS QR", () => admin().doc("siteSettings/site").set({ gcashQrUrl: "javascript:alert(1)" }));
await no("member can't change the MMS QR", () => as("m1").doc("siteSettings/site").set({ gcashQrUrl: "https://evil.example/qr.png" }));
await ok("admin writes guest steps", () => admin().doc("siteSettings/site").set({ guestSteps: [{ tag: "01", title: "Create a free account" }] }));
await no("reject over 80 heading rows", () => admin().doc("siteSettings/site").set({ headings: Array.from({ length: 81 }, () => ({ block: "x" })) }));
await no("reject ticker as text", () => admin().doc("siteSettings/site").set({ tickerItems: "Climb" }));
await no("reject unknown settings field", () => admin().doc("siteSettings/site").set({ theme: "dark" }));
await no("reject other settings doc", () => admin().doc("siteSettings/other").set({ motto: "x" }));
await no("reject updatedAt as text", () => admin().collection("faqs").add({ q: "Q", a: "A", order: 1, updatedAt: "today" }));
await no("reject survey closes as map", () => admin().collection("surveys").add({ ...survey, closes: { d: 1 } }));
await no("member cannot write site settings", () => m1().doc("siteSettings/site").set({ previewNotice: "" }));
await ok("guest reads site stats", () => anon().doc("siteStats/public").get());
await no("admin cannot forge site stats", () => admin().doc("siteStats/public").set({ accounts: 9999 }));
await ok("guest reads mountains", () => anon().doc("mountains/apo").get());
await ok("admin sets a trail class", () => admin().doc("mountains/apo").update({ trailClass: "7/9", type: "Major", updatedAt: new Date() }));
await no("admin cannot change Wikipedia facts", () => admin().doc("mountains/apo").update({ elevationM: 3000 }));
await no("admin cannot add a mountain", () => admin().doc("mountains/new").set({ name: "Mt. New" }));
await no("member cannot rate a mountain", () => m1().doc("mountains/apo").update({ trailClass: "1/9" }));
await no("admin cannot update site stats", () => admin().doc("siteStats/public").update({ accounts: 9999 }));
await no("admin cannot delete site stats", () => admin().doc("siteStats/public").delete());

console.log("Firestore: inquiries, reviews, faqs, glossary, media");
await seed();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("inquiries/i1").set({ name: "Ana", email: "ana@x.com", interest: "membership", message: "Hi", consent: true, createdAt: ts });
  await db.doc("reviews/pub").set({ climbTitle: "Pulag", name: "Ana", rating: 5, quote: "Great", published: true, publishedAt: ts });
  await db.doc("reviews/draft").set({ climbTitle: "Pulag", name: "Ben", rating: 4, quote: "Good", published: false, publishedAt: ts });
});
const inq = { name: "Ana", email: "ana@x.com", interest: "membership", message: "How do I join?", consent: true, uid: "m1", createdAt: FV.serverTimestamp() };
await no("signed-out guest cannot send an inquiry (account first)", () => anon().collection("inquiries").add(inq));
await ok("member account sends an inquiry", () => m1().collection("inquiries").add(inq));
await ok("inquiry with phone", () => m1().collection("inquiries").add({ ...inq, phone: "0917 000 0000" }));
await no("reject inquiry under someone else's uid", () => m2().collection("inquiries").add(inq));
const noUid = Object.fromEntries(Object.entries(inq).filter(([k]) => k !== "uid"));
await no("reject inquiry without uid", () => m1().collection("inquiries").add(noUid));
await no("reject bad email", () => m1().collection("inquiries").add({ ...inq, email: "not-an-email" }));
await no("reject unknown interest", () => m1().collection("inquiries").add({ ...inq, interest: "sales" }));
await no("reject client-set createdAt", () => m1().collection("inquiries").add({ ...inq, createdAt: ts }));
await no("reject oversized message", () => m1().collection("inquiries").add({ ...inq, message: "x".repeat(2001) }));
await no("reject extra field", () => m1().collection("inquiries").add({ ...inq, status: "done" }));
await no("reject inquiry without consent", () => m1().collection("inquiries").add({ ...inq, consent: false }));
await no("reject empty message", () => m1().collection("inquiries").add({ ...inq, message: "" }));
await no("reject empty name", () => anon().collection("inquiries").add({ ...inq, name: "" }));
await no("reject blank message", () => anon().collection("inquiries").add({ ...inq, message: "   " }));
await no("guest cannot edit an inquiry", () => anon().doc("inquiries/i1").update({ message: "changed" }));
await no("guest cannot delete an inquiry", () => anon().doc("inquiries/i1").delete());
await no("guest cannot read inquiries", () => anon().doc("inquiries/i1").get());
await no("member cannot read inquiries", () => m1().collection("inquiries").get());
await ok("admin reads inquiries", () => admin().collection("inquiries").get());
const review = { climbTitle: "Pulag", name: "Ana", rating: 5, quote: "Best sunrise.", published: true, publishedAt: ts, feedbackId: "c1_m1" };
await ok("guest reads a published review", () => anon().doc("reviews/pub").get());
await no("guest cannot read a draft review", () => anon().doc("reviews/draft").get());
await ok("guest lists published reviews", () => anon().collection("reviews").where("published", "==", true).get());
await ok("admin publishes a review", () => admin().collection("reviews").add(review));
await no("member cannot publish a review", () => m1().collection("reviews").add(review));
await no("reject rating 6", () => admin().collection("reviews").add({ ...review, rating: 6 }));
await ok("guest reads faqs", () => anon().collection("faqs").get());
await ok("admin adds a faq", () => admin().collection("faqs").add({ q: "Do I need experience?", a: "No.", order: 1 }));
await no("member cannot add a faq", () => m1().collection("faqs").add({ q: "Q", a: "A", order: 1 }));
await ok("guest reads program pages", () => anon().collection("programPages").get());
await ok("admin adds a program page", () => admin().collection("programPages").add({ slug: "bmcm", intro: "New intro", facts: [{ value: "6", label: "Months" }] }));
await no("member cannot add a program page", () => m1().collection("programPages").add({ slug: "bmcm" }));
await ok("admin edits a training program page", () => admin().collection("programPages").add({ slug: "first-aid", intro: "Updated" }));
await no("reject unknown program slug", () => admin().collection("programPages").add({ slug: "nope" }));
await no("reject an extra field on a program page", () => admin().collection("programPages").add({ slug: "sart", secret: "x" }));
await no("reject faq without order", () => admin().collection("faqs").add({ q: "Q", a: "A" }));
await ok("guest reads glossary", () => anon().collection("glossary").get());
await ok("admin adds a term", () => admin().collection("glossary").add({ term: "LNT", name: "Leave No Trace", about: "Outdoor ethics." }));
await no("member cannot add a term", () => m1().collection("glossary").add({ term: "X", name: "X", about: "X" }));
const video = { kind: "video", title: "Pinatubo", url: "https://upload.wikimedia.org/v.webm", order: 1, poster: "/images/p.webp" };
await ok("guest reads media", () => anon().collection("media").get());
await ok("admin adds a video", () => admin().collection("media").add(video));
await ok("admin adds a site photo", () => admin().collection("media").add({ kind: "photo", title: "Summit", url: "/images/s.webp", order: 2 }));
await no("reject javascript: media url", () => admin().collection("media").add({ ...video, url: "javascript:alert(1)" }));
await no("reject image path with ..", () => admin().collection("media").add({ ...video, url: "/images/../admin" }));
await no("reject blank faq answer", () => admin().collection("faqs").add({ q: "Q", a: "   ", order: 1 }));
await no("reject blank announcement title", () => admin().collection("announcements").add({ ...ann, title: " " }));
await no("reject unknown media kind", () => admin().collection("media").add({ ...video, kind: "audio" }));
await no("reject javascript: poster", () => admin().collection("media").add({ ...video, poster: "javascript:alert(1)" }));
await no("member cannot add media", () => m1().collection("media").add(video));

console.log("Storage");
const png = new Uint8Array([137, 80, 78, 71]);
const sm1 = () => env.authenticatedContext("m1", { email: "m1@x.com" }).storage();
const sm2 = () => env.authenticatedContext("m2", { email: "m2@x.com" }).storage();
const sad = () => env.authenticatedContext("admin", { email: "a@x.com", admin: true }).storage();
const scon = () => env.authenticatedContext("con1", { email: "c@x.com", contributor: true }).storage();
await ok("member uploads own receipt", () => sm1().ref("payment-proofs/c1/m1/1_r.png").put(png, { contentType: "image/png" }));
await ok("member reads own receipt", () => sm1().ref("payment-proofs/c1/m1/1_r.png").getMetadata());
await no("other member cannot read it", () => sm2().ref("payment-proofs/c1/m1/1_r.png").getMetadata());
await no("other member cannot list folder", () => sm2().ref("payment-proofs/c1/m1").listAll());
await ok("admin reads it", () => sad().ref("payment-proofs/c1/m1/1_r.png").getMetadata());
await ok("member uploads own profile photo", () => sm1().ref("profile-photos/m1/avatar").put(png, { contentType: "image/png" }));
await no("guest account cannot see another's profile photo", () => sm2().ref("profile-photos/m1/avatar").getMetadata());
await no("another member cannot replace someone's profile photo", () => env.authenticatedContext("exec1").storage().ref("profile-photos/m1/avatar").put(png, { contentType: "image/png" }));
await ok("anyone sees a public member photo", () => env.unauthenticatedContext().storage().ref("public-photos/m1/1").getMetadata().catch((e) => { if (e.code !== "storage/object-not-found") throw e; }));
await no("nobody uploads a public member photo directly", () => sad().ref("public-photos/m1/1").put(png, { contentType: "image/png" }));
await no("member cannot overwrite own receipt", () => sm1().ref("payment-proofs/c1/m1/1_r.png").put(png, { contentType: "image/png" }));
await no("member cannot upload into another's folder", () => sm2().ref("payment-proofs/c1/m1/2_r.png").put(png, { contentType: "image/png" }));
await ok("admin uploads for walk-in", () => sad().ref("payment-proofs/c1/reg123/1_r.pdf").put(png, { contentType: "application/pdf" }));
await ok("docx medical cert allowed", () => sm1().ref("medical-cert-uploads/c1/m1/1_m.docx").put(png, { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
await no("html upload denied", () => sm1().ref("medical-cert-uploads/c1/m1/1_m.html").put(png, { contentType: "text/html" }));
await no("member cannot replace GCash QR", () => sm1().ref("gcash-qr/c1/qr.png").put(png, { contentType: "image/png" }));
await ok("admin sets GCash QR", () => sad().ref("gcash-qr/c1/qr.png").put(png, { contentType: "image/png" }));
await ok("member uploads a poster to own folder", () => sm1().ref("event-posters/m1/1_p.jpg").put(png, { contentType: "image/jpeg" }));
await ok("anyone reads a poster", () => env.unauthenticatedContext().storage().ref("event-posters/m1/1_p.jpg").getMetadata());
await no("member cannot upload to someone else's poster folder", () => sm1().ref("event-posters/m2/1_p.jpg").put(png, { contentType: "image/jpeg" }));
await no("poster must be an image", () => sm1().ref("event-posters/m1/2_p.pdf").put(png, { contentType: "application/pdf" }));
await no("guest cannot upload a poster", () => env.unauthenticatedContext().storage().ref("event-posters/x/1_p.jpg").put(png, { contentType: "image/jpeg" }));
await ok("member uploads own shared photo", () => sm1().ref("member-photos/m1/avatar").put(png, { contentType: "image/png" }));
await no("member cannot set another member's photo", () => sm2().ref("member-photos/m1/avatar").put(png, { contentType: "image/png" }));
await ok("admin sets a member's photo", () => sad().ref("member-photos/m1/avatar").put(png, { contentType: "image/png" }));
await ok("contributor reads a member's payment receipt", () => scon().ref("payment-proofs/c1/m1/r.png").getMetadata().catch((e) => { if (e.code !== "storage/object-not-found") throw e; }));
await no("contributor cannot read a merch receipt", () => scon().ref("merch-receipts/x/m1/r.png").getMetadata());
await ok("contributor uploads a climb poster", () => scon().ref("climbs/c1/poster.png").put(png, { contentType: "image/png" }));
await no("contributor cannot delete a climb image", () => scon().ref("climbs/c1/poster.png").delete());
await ok("public reads GCash QR", () => env.unauthenticatedContext().storage().ref("gcash-qr/c1/qr.png").getMetadata());
await ok("admin uploads then deletes template", async () => { await sad().ref("permit-templates/c1/t.pdf").put(png, { contentType: "application/pdf" }); await sad().ref("permit-templates/c1/t.pdf").delete(); });

console.log("Firestore: groups and content entries (ADR 0010)");
await seed();
const entry = (uid, page, extra = {}) => ({ page, title: "Pulag climb", data: { date: "2026-12-05" }, status: "pending", submittedBy: uid, createdAt: FV.serverTimestamp(), ...extra });
await no("member cannot set their own groups", () => m1().doc("users/m1").update({ groups: ["bot"] }));
await no("member cannot create a profile with groups", () => as("newbie").doc("users/newbie").set({ role: "member", groups: ["bot"] }));
await ok("admin sets groups", () => admin().doc("users/m1").update({ groups: ["tcom"] }));
await no("admin cannot set an unknown group", () => admin().doc("users/m2").update({ groups: ["king"] }));
await ok("BOT member changes someone's groups", () => as("bot1").doc("users/m2").update({ groups: ["execom"], updatedAt: FV.serverTimestamp() }));
await no("BOT member cannot change a role", () => as("bot1").doc("users/m2").update({ role: "admin" }));

// ADR 0021: admin comes with a committee; contributors run every climb, nothing else.
await no("admin cannot make a non-committee account an admin", () => admin().doc("users/plain1").update({ role: "admin" }));
await ok("admin makes a committee member an admin", () => admin().doc("users/tcom2").update({ role: "admin" }));
await ok("admin makes an account a contributor", () => admin().doc("users/plain1").update({ role: "contributor" }));
await no("admin cannot set an unknown role", () => admin().doc("users/plain1").update({ role: "owner" }));
await no("a new climb cannot omit its roster owner", () => as("con1").doc("climbs/no_owner").set({ status: "draft", title: "No owner" }));
await ok("a contributor creates a climb and its roster atomically", () => {
  const db = as("con1");
  const batch = db.batch();
  batch.set(db.doc("climbs/newclimb"), { status: "open", type: "minor", title: "New climb", rosterId: "2026-12-12-climb--newclimb" });
  batch.set(db.doc("eventRosterOwners/2026-12-12-climb--newclimb"), { entryId: "", climbId: "newclimb" });
  return batch.commit();
});
await ok("a member RSVPs to an active climb roster", () => m1().doc("eventRsvps/2026-12-12-climb--newclimb__m1").set({
  eventId: "2026-12-12-climb--newclimb", uid: "m1", status: "interested", updatedAt: FV.serverTimestamp(),
}));
await ok("a contributor cancels a climb", () => as("con1").doc("climbs/newclimb").update({ status: "cancelled" }));
await no("a member cannot RSVP to a cancelled climb", () => m2().doc("eventRsvps/2026-12-12-climb--newclimb__m2").set({
  eventId: "2026-12-12-climb--newclimb", uid: "m2", status: "interested", updatedAt: FV.serverTimestamp(),
}));
await no("a contributor cannot change a climb's roster", () => as("con1").doc("climbs/newclimb").update({ rosterId: "2026-12-13-climb--newclimb" }));
await no("a contributor cannot change a climb's roster access", () => as("con1").doc("climbs/newclimb").update({ type: "training" }));
await no("a climb cannot be deleted without retiring its roster", () => admin().doc("climbs/newclimb").delete());
await ok("an admin deletes a climb and retires its roster", () => {
  const db = admin();
  const batch = db.batch();
  batch.update(db.doc("eventRosterOwners/2026-12-12-climb--newclimb"), { retired: true });
  batch.delete(db.doc("climbs/newclimb"));
  return batch.commit();
});
await ok("contributor edits a climb", () => as("con1").doc("climbs/c1").update({ title: "Pulag (Ambangeg)" }));
await no("contributor cannot delete a climb", () => as("con1").doc("climbs/c1").delete());
await ok("contributor reads a climb's registrations", () => as("con1").collection("registrations").where("climbId", "==", "c1").get());
await ok("contributor verifies a payment", () => as("con1").doc("registrations/r_unpaid").update({ paymentStatus: "verified" }));
await no("contributor cannot move a registration to another climb", () => as("con1").doc("registrations/r_unpaid").update({ climbId: "c2" }));
await no("contributor cannot delete a registration", () => as("con1").doc("registrations/r_unpaid").delete());
await ok("contributor saves climb contacts", () => as("con1").doc("climbContacts/c1").set({ title: "Pulag", contacts: [] }));
await ok("contributor logs a registration change", () => as("con1").collection("auditLog").add({ actorUid: "con1", action: "payment verified", targetType: "registration", targetId: "r_unpaid", createdAt: FV.serverTimestamp() }));
await no("contributor cannot read accounts", () => as("con1").doc("users/m1").get());
await no("contributor cannot change roles", () => as("con1").doc("users/m2").update({ role: "contributor" }));
await no("contributor cannot read the audit log", () => as("con1").collection("auditLog").get());
await no("ExeCom cannot change groups", () => as("exec1").doc("users/m2").update({ groups: ["bot"] }));
await seed();
await ok("TCom submits a trails entry", () => as("tcom1").collection("contentEntries").add(entry("tcom1", "trails")));
const calendarEntry = (db, uid, id, fields, extra = {}) => {
  const ref = db.doc(`contentEntries/${id}`);
  const rosterId = `${fields.date}-${fields.course === "bmcm" ? "m--" : ""}event--${id.toLowerCase()}`;
  const batch = db.batch();
  batch.set(ref, entry(uid, "calendar", { ...extra, data: { ...fields, rosterId } }));
  batch.set(db.doc(`eventRosterOwners/${rosterId}`), { entryId: id });
  return batch.commit();
};
await ok("TCom publishes its own calendar entry", () => calendarEntry(as("tcom1"), "tcom1", "published1", { date: "2026-12-05" }, { status: "published" }));
await ok("TCom tags a calendar event with a training course", () => calendarEntry(as("tcom1"), "tcom1", "firstaid", { date: "2026-12-06", kind: "training", course: "first-aid" }));
const sessionFeeData = { fees: '[{"label":"Course","amount":"500"}]' };
await ok("TCom saves public session and private fees atomically", () => {
  const db = as("tcom1"), batch = db.batch(), rosterId = "2026-12-06-event--session-fees";
  batch.set(db.doc("contentEntries/session-fees"), entry("tcom1", "calendar", {
    status: "published", data: { date: "2026-12-06", kind: "training", rosterId },
  }));
  batch.set(db.doc(`eventRosterOwners/${rosterId}`), { entryId: "session-fees" });
  batch.set(db.doc("trainingSessionFees/session-fees"), sessionFeeData);
  return batch.commit();
});
await no("public calendar entry cannot add training fees", () => as("tcom1").doc("contentEntries/session-fees").update({ "data.fees": sessionFeeData.fees }));
await no("guest cannot read private session fees", () => anon().doc("trainingSessionFees/session-fees").get());
await no("signed-in nonmember cannot read private session fees", () => m2().doc("trainingSessionFees/session-fees").get());
await no("a contributor without a calendar or trainee role cannot read session fees", () => as("con1").doc("trainingSessionFees/session-fees").get());
await ok("admin sets member access for training fee tests", () => admin().doc("users/m1").update({ accountType: "member" }));
await no("MMS member outside the session roster cannot read its fees", () => m1().doc("trainingSessionFees/session-fees").get());
await ok("TCom links a trainee to the session's owned roster", () => as("tcom1").doc("eventParticipants/2026-12-06-event--session-fees__m1").set({
  eventId: "2026-12-06-event--session-fees", uid: "m1", name: "Trainee", addedBy: "tcom1", updatedAt: FV.serverTimestamp(),
}));
await ok("MMS trainee on the active roster reads fees for their published session", () => m1().doc("trainingSessionFees/session-fees").get());
await ok("organizers can grant fees to an account-linked trainee without MMS membership", async () => {
  await as("tcom1").doc("eventParticipants/2026-12-06-event--session-fees__m2").set({
    eventId: "2026-12-06-event--session-fees", uid: "m2", name: "Guest Trainee", addedBy: "tcom1", updatedAt: FV.serverTimestamp(),
  });
  await m2().doc("trainingSessionFees/session-fees").get();
});
await ok("another training officer reads published session fees", () => as("tcom2").doc("trainingSessionFees/session-fees").get());
await no("another training officer cannot edit session fees", () => as("tcom2").doc("trainingSessionFees/session-fees").set(sessionFeeData));
await no("MMS member cannot list the private session fee collection", () => m1().collection("trainingSessionFees").get());
await ok("TCom takes its session back to draft", () => as("tcom1").doc("contentEntries/session-fees").update({ status: "draft" }));
await no("MMS member cannot read fees for a draft session", () => m1().doc("trainingSessionFees/session-fees").get());
await ok("ExeCom can read fees to review a draft session", () => as("exec1").doc("trainingSessionFees/session-fees").get());
await ok("ExeCom can open an edit on a draft session with no fee document", () => as("exec1").doc("trainingSessionFees/firstaid").get());
await ok("a course session links to an existing training record", () => calendarEntry(as("tcom1"), "tcom1", "training-link", { date: "2026-12-06", kind: "training", course: "amc", trainingRecordId: "train1" }));
await ok("a complete BMC Proper session can link its training record", () => calendarEntry(as("tcom1"), "tcom1", "complete-training-link", {
  date: "2026-12-06", endDate: "2026-12-07", place: "Venue", kind: "training", course: "bmcm",
  trainingRecordId: "train1", bmcProper: "1", activities: "Activities", expectations: "Expectations", needs: "Needs",
  agenda: "[]", speakers: "[]", required: "1", hike: "1", officers: "[]", itinerary: "[]",
  details: "Details", url: "https://example.org", poster: "https://example.org/poster.jpg", expenses: "[]",
}, { status: "published" }));
await no("a session cannot link to a non-training climb", () => calendarEntry(as("tcom1"), "tcom1", "wrong-training-link", { date: "2026-12-06", kind: "training", course: "amc", trainingRecordId: "c1" }));
await no("a session cannot link to a missing training record", () => calendarEntry(as("tcom1"), "tcom1", "missing-training-link", { date: "2026-12-06", kind: "training", course: "amc", trainingRecordId: "missing" }));
await no("a non-training event cannot link to a training record", () => calendarEntry(as("tcom1"), "tcom1", "event-training-link", { date: "2026-12-06", kind: "event", course: "amc", trainingRecordId: "train1" }));
await ok("TCom explicitly identifies a BMCM session as BMC Proper", () => calendarEntry(as("tcom1"), "tcom1", "proper", { date: "2026-12-06", kind: "training", course: "bmcm", bmcProper: "1" }));
await no("another course cannot be marked as BMC Proper", () => calendarEntry(as("tcom1"), "tcom1", "wrongcourse", { date: "2026-12-06", kind: "training", course: "first-aid", bmcProper: "1" }));
await no("a non-training event cannot be marked as BMC Proper", () => calendarEntry(as("tcom1"), "tcom1", "wrongkind", { date: "2026-12-06", kind: "event", course: "bmcm", bmcProper: "1" }));
await no("a BMC Proper marker cannot use an arbitrary value", () => calendarEntry(as("tcom1"), "tcom1", "badproper", { date: "2026-12-06", kind: "training", course: "bmcm", bmcProper: "0" }));
const atomicRoster = "2026-12-13-m--event--atomic";
const atomicParticipant = (uid) => ({ eventId: atomicRoster, uid, name: "Officer", addedBy: "tcom1", updatedAt: FV.serverTimestamp() });
await ok("a published event and its officer can be created atomically", () => {
  const db = as("tcom1");
  const batch = db.batch();
  batch.set(db.doc("contentEntries/atomic"), entry("tcom1", "calendar", { status: "published", data: { date: "2026-12-13", course: "bmcm", rosterId: atomicRoster } }));
  batch.set(db.doc(`eventRosterOwners/${atomicRoster}`), { entryId: "atomic" });
  batch.set(db.doc(`eventParticipants/${atomicRoster}__tcom1`), atomicParticipant("tcom1"));
  for (let i = 0; i < 15; i++) {
    batch.set(db.doc(`eventParticipants/${atomicRoster}__officer${i}`), atomicParticipant(`officer${i}`));
  }
  return batch.commit();
});
await no("a roster cannot receive a participant while it is retired", () => {
  const db = admin();
  const batch = db.batch();
  batch.update(db.doc(`eventRosterOwners/${atomicRoster}`), { retired: true });
  batch.delete(db.doc("contentEntries/atomic"));
  batch.set(db.doc(`eventParticipants/${atomicRoster}__admin`), { ...atomicParticipant("admin"), addedBy: "admin" });
  return batch.commit();
});
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("contentEntries/rope-work").set(entry("tcom1", "calendar", { data: { date: "2026-12-06", kind: "training", course: "bmcm", rosterId: "2026-12-06-m--rope-work" } }));
  await db.doc("eventRosterOwners/2026-12-06-m--rope-work").set({ entryId: "rope-work" });
});
await ok("a migrated training event can retain its roster ID", () => as("tcom1").doc("contentEntries/rope-work").update({ title: "Rope practice" }));
await no("training event rejects an invalid roster ID", () => as("tcom1").collection("contentEntries").add(entry("tcom1", "calendar", { data: { date: "2026-12-06", kind: "training", rosterId: "not-an-event-id" } })));
await no("a second event cannot reuse another event's roster ID", () => as("tcom1").doc("contentEntries/second-rope-work").set(entry("tcom1", "calendar", { data: { date: "2026-12-06", kind: "training", rosterId: "2026-12-06-m--rope-work" } })));
await no("a training event cannot omit its roster ID", () => as("tcom1").doc("contentEntries/no-roster").set(entry("tcom1", "calendar", { data: { date: "2026-12-06", kind: "training" } })));
await no("a roster owner cannot be changed", () => as("tcom1").doc("eventRosterOwners/2026-12-06-m--rope-work").set({ entryId: "second-rope-work" }));
await no("a roster owner cannot be deleted", () => as("tcom1").doc("eventRosterOwners/2026-12-06-m--rope-work").delete());
await no("a roster cannot be retired while its event exists", () => as("tcom1").doc("eventRosterOwners/2026-12-06-m--rope-work").update({ retired: true }));
await no("a training event cannot change its roster ID", () => as("tcom1").doc("contentEntries/rope-work").update({ "data.rosterId": "2026-12-06-event--firstaid" }));
await no("a training event cannot remove its roster ID", () => as("tcom1").doc("contentEntries/rope-work").update({ "data.rosterId": FV.delete() }));
await no("a training event cannot change BMCM access on its existing roster", () => as("tcom1").doc("contentEntries/rope-work").update({ "data.course": "first-aid" }));
await no("a client cannot reserve an arbitrary legacy roster", () => as("tcom1").doc("eventRosterOwners/2026-12-06-m--legacy").set({ entryId: "second-rope-work" }));
await env.withSecurityRulesDisabled(async (c) => {
  await c.firestore().doc("eventRosterOwners/2026-12-07-planned").set({ entryId: "sample--2026-12-07-planned" });
  await c.firestore().doc("eventRosterOwners/2026-12-08-climb").set({ entryId: "" });
});
await ok("a verified planned event retains its existing roster", () => as("tcom1").doc("contentEntries/sample--2026-12-07-planned").set(entry("tcom1", "calendar", { data: { date: "2026-12-07", rosterId: "2026-12-07-planned" } })));
await no("a reserved climb roster cannot be claimed by an event", () => as("tcom1").doc("contentEntries/climb").set(entry("tcom1", "calendar", { data: { date: "2026-12-08", rosterId: "2026-12-08-climb" } })));
await ok("TCom adds what trainees will do and what is expected", () => calendarEntry(as("tcom1"), "tcom1", "bmcm", { date: "2026-12-06", kind: "training", course: "bmcm", activities: "Rope work", expectations: "Be on time", needs: "Harness" }));
await ok("TCom lists who serves on an event's shifts", () => calendarEntry(as("tcom1"), "tcom1", "team", { date: "2026-12-06", kind: "event", team: "x".repeat(12000) }));
await no("reject an over-long event team", () => calendarEntry(as("tcom1"), "tcom1", "longteam", { date: "2026-12-06", kind: "event", team: "x".repeat(12001) }));
await no("a training session has no event team", () => calendarEntry(as("tcom1"), "tcom1", "trainingteam", { date: "2026-12-06", kind: "training", course: "first-aid", team: "[]" }));
await no("reject over-long trainee expectations", () => calendarEntry(as("tcom1"), "tcom1", "longexp", { date: "2026-12-06", expectations: "x".repeat(2001) }));
await no("reject an over-long training course", () => calendarEntry(as("tcom1"), "tcom1", "longcourse", { date: "2026-12-06", course: "x".repeat(21) }));
await no("TCom cannot submit membership", () => as("tcom1").collection("contentEntries").add(entry("tcom1", "membership")));
await no("TCom cannot submit as someone else", () => calendarEntry(as("tcom1"), "bot1", "forged", { date: "2026-12-05" }));
await ok("ExeCom submits membership", () => as("exec1").collection("contentEntries").add(entry("exec1", "membership")));
await ok("ExeCom submits about", () => as("exec1").collection("contentEntries").add(entry("exec1", "about")));
await no("TCom cannot submit about", () => as("tcom1").collection("contentEntries").add(entry("tcom1", "about")));
await ok("BOT submits any page", () => as("bot1").collection("contentEntries").add(entry("bot1", "media")));
await no("plain member cannot submit", () => calendarEntry(m2(), "m2", "plain", { date: "2026-12-05" }));
await no("guest cannot submit", () => calendarEntry(anon(), "x", "guest", { date: "2026-12-05" }));
await no("entry rejects a made-up page", () => admin().collection("contentEntries").add(entry("admin", "secrets")));
await ok("entry accepts an https link", () => calendarEntry(admin(), "admin", "link", { date: "2026-12-05", url: "https://example.org/x" }));
await ok("calendar entry accepts an https poster", () => calendarEntry(admin(), "admin", "poster", { date: "2026-12-05", poster: "https://firebasestorage.googleapis.com/v0/b/x/o/p.jpg" }));
await ok("calendar entry accepts an upper-case HTTPS poster", () => calendarEntry(admin(), "admin", "posterupper", { date: "2026-12-05", poster: "HTTPS://x.org/p.jpg" }));
await no("calendar entry rejects a non-https poster", () => calendarEntry(admin(), "admin", "posterhttp", { date: "2026-12-05", poster: "http://example.org/p.jpg" }));
await ok("entry accepts an upper-case HTTPS link", () => calendarEntry(admin(), "admin", "linkupper", { date: "2026-12-05", url: "HTTPS://example.org/x" }));
await ok("calendar entry can be marked removed", () => calendarEntry(admin(), "admin", "removed", { date: "2026-12-05", removed: "1" }));
await no("removed mark is one character", () => calendarEntry(admin(), "admin", "removedbad", { date: "2026-12-05", removed: "yes" }));
await no("entry rejects a javascript link", () => calendarEntry(admin(), "admin", "badlink", { date: "2026-12-05", url: "javascript:alert(1)" }));
await no("entry rejects an empty title", () => calendarEntry(admin(), "admin", "emptytitle", { date: "2026-12-05" }, { title: "" }));
await no("entry rejects unknown fields", () => calendarEntry(admin(), "admin", "extrafield", { date: "2026-12-05" }, { extra: 1 }));
await no("entry rejects unknown data keys", () => calendarEntry(admin(), "admin", "junk", { date: "2026-12-05", junk: "x" }));
await no("entry rejects oversized data", () => calendarEntry(admin(), "admin", "longdata", { date: "2026-12-05", details: "x".repeat(2001) }));
await no("entry rejects a long submitter name", () => calendarEntry(admin(), "admin", "longname", { date: "2026-12-05" }, { submittedByName: "x".repeat(201) }));
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("contentEntries/pub").set(entry("tcom1", "calendar", { status: "published", data: { date: "2026-12-05", rosterId: "2026-12-05-pulag" } }));
  await db.doc("eventRosterOwners/2026-12-05-pulag").set({ entryId: "pub" });
  await db.doc("contentEntries/pend").set(entry("tcom1", "calendar"));
  await db.doc("contentEntries/memb").set(entry("exec1", "membership"));
  await db.doc("contentEntries/mine").set(entry("tcom1", "media"));
});
await ok("guest reads a published entry", () => anon().doc("contentEntries/pub").get());
await no("guest cannot read a pending entry", () => anon().doc("contentEntries/pend").get());
await ok("submitter reads their pending entry", () => as("tcom1").doc("contentEntries/pend").get());
await no("another member cannot read a pending entry", () => m2().doc("contentEntries/pend").get());
await ok("ExeCom reads a pending entry", () => as("exec1").doc("contentEntries/pend").get());
await ok("ExeCom approves a TCom entry", () => as("exec1").doc("contentEntries/pend").update({ status: "published", reviewedBy: "exec1", publishedAt: FV.serverTimestamp() }));
await ok("BOT rejects with a note", () => as("bot1").doc("contentEntries/memb").update({ status: "rejected", reviewedBy: "bot1", note: "Check the fee" }));
await no("reviewer cannot change who submitted", () => as("bot1").doc("contentEntries/pub").update({ submittedBy: "bot1" }));
await ok("TCom edits its own entry", () => as("tcom1").doc("contentEntries/pub").update({ title: "Pulag climb (moved)" }));
await ok("TCom publishes and unpublishes its own entry (no reviewedBy)", async () => {
  await as("tcom1").doc("contentEntries/mine").update({ status: "published", note: "", updatedAt: FV.serverTimestamp(), publishedAt: FV.serverTimestamp() });
  await as("tcom1").doc("contentEntries/mine").update({ status: "draft", note: "", updatedAt: FV.serverTimestamp() });
});
await no("TCom cannot touch reviewedBy", () => as("tcom1").doc("contentEntries/pub").update({ reviewedBy: "tcom1" }));
await no("TCom cannot edit a membership entry", () => as("tcom1").doc("contentEntries/memb").update({ title: "Changed" }));
const retireEvent = (db, id, rosterId) => {
  const batch = db.batch();
  batch.update(db.doc(`eventRosterOwners/${rosterId}`), { retired: true });
  batch.delete(db.doc(`contentEntries/${id}`));
  return batch.commit();
};
await no("member cannot delete a published entry", () => retireEvent(as("tcom1"), "pub", "2026-12-05-pulag"));
await ok("submitter deletes their pending entry", () => as("tcom1").doc("contentEntries/mine").delete());
const logEntry = (uid, type) => ({ actorUid: uid, actorName: uid, action: "content published", targetType: type, targetId: "e1", createdAt: FV.serverTimestamp() });
await ok("TCom logs a content action", () => as("tcom1").collection("auditLog").add(logEntry("tcom1", "content")));
await ok("ExeCom logs a content action", () => as("exec1").collection("auditLog").add(logEntry("exec1", "content")));
await no("TCom cannot log a non-content action", () => as("tcom1").collection("auditLog").add(logEntry("tcom1", "user")));
await no("plain member cannot log a content action", () => m2().collection("auditLog").add(logEntry("m2", "content")));
await no("TCom cannot read the audit log", () => as("tcom1").collection("auditLog").limit(1).get());
await no("an event cannot be deleted without retiring its roster", () => admin().doc("contentEntries/pub").delete());
await ok("admin deletes an event and retires its roster", () => retireEvent(admin(), "pub", "2026-12-05-pulag"));
await no("a deleted event's roster cannot be reused", () => admin().doc("contentEntries/pub").set(entry("admin", "calendar", { data: { date: "2026-12-05", rosterId: "2026-12-05-pulag" } })));

console.log("Firestore: ExeCom and TCom task tracker (ADR 0012)");
await seed();
const task = (uid, extra = {}) => ({ title: "Book venue", committee: "execom", status: "todo", ownerUid: "", ownerName: "", startDate: "2026-12-01", dueDate: "2026-12-10", notes: "", createdBy: uid, createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp(), ...extra });
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc("tasks/t1").set(task("exec1")); });
for (const who of ["tcom1", "exec1", "bot1"]) {
  await ok(`${who} reads tasks`, () => as(who).doc("tasks/t1").get());
  await ok(`${who} adds a task`, () => as(who).collection("tasks").add(task(who)));
  await ok(`${who} edits a task`, () => as(who).doc("tasks/t1").update({ status: "doing", updatedAt: FV.serverTimestamp() }));
}
const event = (uid, extra = {}) => ({ at: FV.serverTimestamp(), byUid: uid, byName: "Ana", summary: "Status To do → Done", ...extra });
await ok("task records its editor", () => as("exec1").doc("tasks/t1").update({ status: "doing", updatedBy: "exec1", updatedAt: FV.serverTimestamp() }));
await no("task cannot name someone else as editor", () => as("exec1").doc("tasks/t1").update({ status: "todo", updatedBy: "tcom1", updatedAt: FV.serverTimestamp() }));
await ok("officer adds a task history entry", () => as("exec1").collection("tasks/t1/history").add(event("exec1")));
await ok("officer reads task history", () => as("tcom1").collection("tasks/t1/history").get());
await no("history entry cannot name another person", () => as("exec1").collection("tasks/t1/history").add(event("tcom1")));
await no("history entry needs the server time", () => as("exec1").collection("tasks/t1/history").add(event("exec1", { at: "yesterday" })));
await no("history entry rejects unknown fields", () => as("exec1").collection("tasks/t1/history").add(event("exec1", { extra: 1 })));
await no("plain member cannot read task history", () => m2().collection("tasks/t1/history").get());
await no("history entries cannot be edited", async () => { const r = await as("exec1").collection("tasks/t1/history").add(event("exec1")); await r.update({ summary: "x" }); });
await no("history entries stay while their task exists", async () => { const r = await as("exec1").collection("tasks/t1/history").add(event("exec1")); await r.delete(); });
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc("tasks/gone/history/h1").set({ at: new Date(), byUid: "exec1", byName: "Ana", summary: "x" }); });
await ok("history entries can go once their task is gone", () => as("exec1").doc("tasks/gone/history/h1").delete());
await no("a plain member cannot delete history", async () => { await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc("tasks/gone/history/h2").set({ at: new Date(), byUid: "exec1", byName: "Ana", summary: "x" }); }); await m2().doc("tasks/gone/history/h2").delete(); });
const note = (uid, extra = {}) => ({ at: FV.serverTimestamp(), byUid: uid, byName: "Ana", text: "Venue booked?", ...extra });
await ok("officer posts a task comment", () => as("exec1").collection("tasks/t1/comments").add(note("exec1")));
await ok("officer reads task comments", () => as("tcom1").collection("tasks/t1/comments").get());
await no("comment cannot name another person", () => as("exec1").collection("tasks/t1/comments").add(note("tcom1")));
await no("comment needs text", () => as("exec1").collection("tasks/t1/comments").add(note("exec1", { text: "" })));
await no("comment over 1000 characters is refused", () => as("exec1").collection("tasks/t1/comments").add(note("exec1", { text: "x".repeat(1001) })));
await no("plain member cannot read task comments", () => m2().collection("tasks/t1/comments").get());
await ok("author removes their comment", async () => { const r = await as("exec1").collection("tasks/t1/comments").add(note("exec1")); await r.delete(); });
await no("another officer cannot remove someone's comment", async () => { const r = await as("exec1").collection("tasks/t1/comments").add(note("exec1")); await as("tcom1").doc(r.path).delete(); });
await no("comments cannot be edited", async () => { const r = await as("exec1").collection("tasks/t1/comments").add(note("exec1")); await r.update({ text: "y" }); });
await ok("task with a priority", () => as("exec1").collection("tasks").add(task("exec1", { priority: "high" })));
await no("task rejects an unknown priority", () => as("exec1").collection("tasks").add(task("exec1", { priority: "urgent" })));
const tpl = (uid, extra = {}) => ({ name: "Climb prep", rows: [{ title: "Book van", committee: "execom", daysBefore: 7, notes: "" }], updatedBy: uid, updatedAt: FV.serverTimestamp(), ...extra });
await ok("admin saves a task template", () => admin().doc("taskTemplates/tp1").set(tpl("admin")));
await ok("officer reads task templates", () => as("tcom1").collection("taskTemplates").get());
await no("officer cannot write a task template", () => as("exec1").collection("taskTemplates").add(tpl("exec1")));
await no("template needs a name", () => admin().collection("taskTemplates").add(tpl("admin", { name: "" })));
await no("template rejects unknown fields", () => admin().collection("taskTemplates").add(tpl("admin", { extra: 1 })));
await no("plain member cannot read templates", () => m2().collection("taskTemplates").get());
const costs = (extra = {}) => ({ items: [{ label: "Supplier", amount: 600 }], updatedAt: FV.serverTimestamp(), ...extra });
await ok("admin saves merch costs (Finance #13)", () => admin().doc("merchCosts/m1").set(costs()));
await ok("admin reads merch costs", () => admin().doc("merchCosts/m1").get());
await no("officer cannot read merch costs", () => as("exec1").doc("merchCosts/m1").get());
await no("officer cannot write merch costs", () => as("exec1").doc("merchCosts/m2").set(costs()));
await no("merch costs reject unknown fields", () => admin().doc("merchCosts/m3").set(costs({ extra: 1 })));
await ok("admin adds a task", () => admin().collection("tasks").add(task("admin")));
await ok("admin adds a BOT task (ADR 0024)", () => admin().collection("tasks").add(task("admin", { committee: "bot" })));
await no("plain member cannot read tasks", () => m2().doc("tasks/t1").get());
await no("plain member cannot add a task", () => m2().collection("tasks").add(task("m2")));
await no("guest cannot read tasks", () => anon().doc("tasks/t1").get());
await no("task cannot be created in someone else's name", () => as("tcom1").collection("tasks").add(task("exec1")));
await no("task rejects a blank title", () => as("exec1").collection("tasks").add(task("exec1", { title: " " })));
await no("task rejects an unknown committee", () => as("exec1").collection("tasks").add(task("exec1", { committee: "sar" })));
await no("task rejects an unknown status", () => as("exec1").collection("tasks").add(task("exec1", { status: "later" })));
await no("task rejects a badly formatted date", () => as("exec1").collection("tasks").add(task("exec1", { dueDate: "10/12/2026" })));
await no("task rejects start after due", () => as("exec1").collection("tasks").add(task("exec1", { startDate: "2026-12-11" })));
await no("task rejects unknown fields", () => as("exec1").collection("tasks").add(task("exec1", { extra: 1 })));
await ok("task may have no dates", () => as("exec1").collection("tasks").add(task("exec1", { startDate: "", dueDate: "" })));
await no("task rejects an impossible date", () => as("exec1").collection("tasks").add(task("exec1", { dueDate: "2026-13-45" })));
await ok("task may carry a checklist, repeat, link and updater", () => as("exec1").collection("tasks").add(task("exec1", { checklist: "[ ] a", repeat: "weekly", link: "/activities/open-climbs", updatedByName: "Ana" })));
await ok("task may carry a 10,000-character checklist", () => as("exec1").collection("tasks").add(task("exec1", { checklist: "x".repeat(10000) })));
await no("task rejects a longer checklist", () => as("exec1").collection("tasks").add(task("exec1", { checklist: "x".repeat(10001) })));
await no("task rejects an unknown repeat", () => as("exec1").collection("tasks").add(task("exec1", { repeat: "daily" })));
await no("task rejects a javascript link", () => as("exec1").collection("tasks").add(task("exec1", { link: "javascript:alert(1)" })));
await no("task rejects a protocol-relative link", () => as("exec1").collection("tasks").add(task("exec1", { link: "//evil.example" })));
await no("task rejects a date outside 2020-2039", () => as("exec1").collection("tasks").add(task("exec1", { dueDate: "2099-01-01" })));
await no("task rejects a forged createdAt", () => as("exec1").collection("tasks").add(task("exec1", { createdAt: "yesterday" })));
await no("task update must stamp updatedAt", () => as("exec1").doc("tasks/t1").update({ status: "done" }));
await no("task creator cannot be changed", () => as("exec1").doc("tasks/t1").update({ createdBy: "tcom1", updatedAt: FV.serverTimestamp() }));
await ok("group member deletes a task", () => as("tcom1").doc("tasks/t1").delete());
await no("plain member cannot delete a task", () => m2().doc("tasks/t1").delete());
const taskLog = (uid, type) => ({ actorUid: uid, actorName: uid, action: "task added", targetType: type, targetId: "t1", createdAt: FV.serverTimestamp() });
await ok("group member logs a task action", () => as("tcom1").collection("auditLog").add(taskLog("tcom1", "task")));
await no("group member cannot log a task action as someone else", () => as("tcom1").collection("auditLog").add(taskLog("exec1", "task")));
await no("plain member cannot log a task action", () => m2().collection("auditLog").add(taskLog("m2", "task")));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc("groupMembers/exec1").set({ name: "Ben", groups: ["execom"] }); });
await ok("group member reads the owner list", () => as("tcom1").doc("groupMembers/exec1").get());
await no("plain member cannot read the owner list", () => m2().doc("groupMembers/exec1").get());
await ok("admin writes an owner entry", () => admin().doc("groupMembers/tcom1").set({ name: "Ana", groups: ["tcom"], updatedAt: FV.serverTimestamp() }));
await ok("BOT writes an owner entry", () => as("bot1").doc("groupMembers/m1").set({ name: "Cy", groups: ["tcom"], updatedAt: FV.serverTimestamp() }));
await no("TCom cannot write an owner entry", () => as("tcom1").doc("groupMembers/m2").set({ name: "Di", groups: ["tcom"], updatedAt: FV.serverTimestamp() }));
await no("owner entry rejects an unknown group", () => admin().doc("groupMembers/m2").set({ name: "Di", groups: ["king"], updatedAt: FV.serverTimestamp() }));
await no("owner entry rejects empty groups", () => admin().doc("groupMembers/m2").set({ name: "Di", groups: [], updatedAt: FV.serverTimestamp() }));
await ok("BOT removes an owner entry", () => as("bot1").doc("groupMembers/m1").delete());
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc("financeSummary/current").set({ climbs: [], totals: {} }); });
await ok("ExeCom reads the finance summary", () => as("exec1").doc("financeSummary/current").get());
await ok("TCom reads the finance summary", () => as("tcom1").doc("financeSummary/current").get());
await ok("BOT reads the finance summary", () => as("bot1").doc("financeSummary/current").get());
await ok("member opts in to a public photo", () => m1().doc("memberDetails/m1").set({ publicPhoto: true }));
await ok("photo upload stamp is a time", () => m1().doc("memberDetails/m1").set({ photoAt: new Date() }, { merge: true }));
await no("public photo opt-in is a yes/no", () => m1().doc("memberDetails/m1").set({ publicPhoto: "yes" }));
const card = { body: "execom", role: "President", name: "Ana", order: 1, current: true };
await ok("Leadership card keeps its published photo on an admin save", () => admin().doc("officers/o1").set({ ...card, photo: "https://firebasestorage.googleapis.com/v0/b/b/o/public-photos%2Fm1%2F1?alt=media" }));
await ok("admin links a Leadership card to an account", () => admin().doc("officers/o1").set({ ...card, uid: "m1" }));
await no("Leadership account link is bounded", () => admin().doc("officers/o1").set({ ...card, uid: "x".repeat(200) }));
await ok("admin links a committee head's account", () => admin().doc("committees/c1").set({ tag: "SART", title: "Search and Rescue", headTitle: "Head", headName: "Ana", description: "", order: 1, headUid: "m1" }));
await no("Leadership card photo must be a safe link", () => admin().doc("officers/o1").set({ ...card, photo: "javascript:alert(1)" }));
await no("nobody reads public photo records", () => admin().doc("publicPhotos/m1").get());
await no("nobody writes public photo records", () => m1().doc("publicPhotos/m1").set({ url: "https://x" }));
await ok("admin reads the finance summary", () => admin().doc("financeSummary/current").get());
await no("guest account cannot read the finance summary", () => m2().doc("financeSummary/current").get());
await no("visitor cannot read the finance summary", () => anon().doc("financeSummary/current").get());
await no("admin cannot forge the finance summary", () => admin().doc("financeSummary/current").set({ totals: { net: 1 } }));

console.log("Firestore: MMS gear (officers)");
const gear = (extra = {}) => ({ name: "Tent 4p", total: 3, holders: [{ name: "Ana", qty: "2", note: "" }], notes: "", updatedAt: FV.serverTimestamp(), ...extra });
for (const who of ["tcom1", "exec1", "bot1"]) await ok(`${who} adds gear`, () => as(who).collection("gear").add(gear()));
await ok("officer reads gear", () => as("bot1").collection("gear").get());
await ok("officer imports 200 gear items in one batch", () => {
  const db = as("tcom1");
  const batch = db.batch();
  for (let i = 0; i < 200; i++) {
    batch.set(db.collection("gear").doc(), { name: `Item ${i}`, total: 1, updatedAt: FV.serverTimestamp() });
  }
  return batch.commit();
});
await ok("officer sets a due date", () => as("exec1").collection("gear").add(gear({ holders: [{ uid: "u1", name: "Ana", qty: "1", due: "2027-01-10" }] })));
await ok("admin adds gear", () => admin().collection("gear").add(gear()));
await no("plain member cannot read gear", () => m2().collection("gear").get());
await no("plain member cannot add gear", () => m2().collection("gear").add(gear()));
await no("guest cannot read gear", () => anon().collection("gear").get());
await no("gear rejects a non-integer total", () => as("exec1").collection("gear").add(gear({ total: "3" })));
await no("gear rejects a negative total", () => as("exec1").collection("gear").add(gear({ total: -1 })));
await no("gear rejects a blank name", () => as("exec1").collection("gear").add(gear({ name: " " })));
await ok("officer adds gear with a photo", () => as("tcom1").collection("gear").add(gear({ photo: "https://example.com/tent.webp" })));
await no("gear rejects a non-https photo", () => as("tcom1").collection("gear").add(gear({ photo: "javascript:alert(1)" })));
await no("gear rejects unknown fields", () => as("exec1").collection("gear").add(gear({ extra: 1 })));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc("gear/g1").set(gear({ updatedAt: new Date() })); });
await ok("officer clears gear photo, holders and notes", () => as("tcom1").doc("gear/g1").set({ photo: FV.delete(), holders: FV.delete(), notes: FV.delete(), updatedAt: FV.serverTimestamp() }, { merge: true }));
await no("plain member cannot edit gear", () => m2().doc("gear/g1").set({ total: 9 }, { merge: true }));
await no("plain member cannot delete gear", () => m2().doc("gear/g1").delete());
await no("gear rejects more than 50 holders", () => as("exec1").collection("gear").add(gear({ holders: Array.from({ length: 51 }, () => ({ name: "A", qty: "1" })) })));
await env.withSecurityRulesDisabled(async (c) => {
  await c.firestore().doc("gearHistory/h1").set({ gear: "Tent", gearId: "g1", uid: "m2", name: "Ben", kind: "took", qty: 1, due: "", at: new Date() });
  await c.firestore().doc("gearHistory/h2").set({ gear: "Tent", gearId: "g1", uid: "other", name: "Ana", kind: "took", qty: 1, due: "", at: new Date() });
});
await ok("officer reads the borrow history", () => as("tcom1").collection("gearHistory").orderBy("at", "desc").limit(200).get());
await ok("member reads their own borrow history", () => m2().collection("gearHistory").where("uid", "==", "m2").get());
await no("member cannot read another's borrow history", () => m2().doc("gearHistory/h2").get());
await no("member cannot list the whole borrow history", () => m2().collection("gearHistory").get());
await no("signed-out visitor cannot read borrow history", () => anon().doc("gearHistory/h1").get());
await no("officer cannot write borrow history", () => as("tcom1").collection("gearHistory").add({ gear: "Tent" }));
await no("admin cannot delete borrow history", () => admin().doc("gearHistory/h1").delete());
await ok("officer deletes gear", () => as("bot1").doc("gear/g1").delete());

console.log("Firestore: event RSVPs (own answer only)");
await seed();
const rsvp = (uid, extra = {}) => ({ eventId: "2026-12-12-nasugbu-trilogy", uid, status: "going", updatedAt: FV.serverTimestamp(), ...extra });
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("eventRosterOwners/2026-12-12-nasugbu-trilogy").set({ entryId: "sample--2026-12-12-nasugbu-trilogy" });
  await db.doc("contentEntries/rsvp-training").set(entry("tcom1", "calendar", { status: "published", data: { date: "2026-12-12", course: "bmcm", rosterId: "2026-12-12-m--rope-work" } }));
  await db.doc("eventRosterOwners/2026-12-12-m--rope-work").set({ entryId: "rsvp-training" });
  await db.doc("eventRosterOwners/2026-12-12-retired").set({ entryId: "old", retired: true });
  await db.doc("eventRosterOwners/2026-12-12-orphan").set({ entryId: "" });
  await db.doc("eventRosterOwners/2026-12-12-wrong").set({ entryId: "rsvp-training" });
  await db.doc("eventRosterOwners/2026-12-12-wrong-climb").set({ entryId: "", climbId: "c1" });
  await db.doc("eventRosterOwners/2026-12-12-removed").set({ entryId: "removed-event" });
  await db.doc("contentEntries/removed-event").set(entry("tcom1", "calendar", { status: "published", data: { date: "2026-12-12", rosterId: "2026-12-12-removed", removed: "1" } }));
  await db.doc("eventRsvps/2026-12-12-retired__m2").set({ eventId: "2026-12-12-retired", uid: "m2", status: "going", updatedAt: new Date() });
});
await no("a member cannot RSVP to an unowned roster", () => m1().doc("eventRsvps/2026-12-12-unowned__m1").set(rsvp("m1", { eventId: "2026-12-12-unowned" })));
await no("a member cannot RSVP to an orphan reservation", () => m1().doc("eventRsvps/2026-12-12-orphan__m1").set(rsvp("m1", { eventId: "2026-12-12-orphan" })));
await no("a member cannot RSVP to a mismatched event owner", () => m1().doc("eventRsvps/2026-12-12-wrong__m1").set(rsvp("m1", { eventId: "2026-12-12-wrong" })));
await no("a member cannot RSVP to a mismatched climb owner", () => m1().doc("eventRsvps/2026-12-12-wrong-climb__m1").set(rsvp("m1", { eventId: "2026-12-12-wrong-climb" })));
await no("a member cannot RSVP to a removed calendar event", () => m1().doc("eventRsvps/2026-12-12-removed__m1").set(rsvp("m1", { eventId: "2026-12-12-removed" })));
await no("a member cannot RSVP to a retired roster", () => m1().doc("eventRsvps/2026-12-12-retired__m1").set(rsvp("m1", { eventId: "2026-12-12-retired" })));
await no("a member cannot change an RSVP on a retired roster", () => m2().doc("eventRsvps/2026-12-12-retired__m2").set(rsvp("m2", { eventId: "2026-12-12-retired", status: "interested" })));
await ok("a member can remove an RSVP on a retired roster", () => m2().doc("eventRsvps/2026-12-12-retired__m2").delete());
await ok("member says going", () => m1().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").set(rsvp("m1")));
await no("an account that isn't an MMS member can't answer a BMCM activity", () => m1().doc("eventRsvps/2026-12-12-m--rope-work__m1").set(rsvp("m1", { eventId: "2026-12-12-m--rope-work" })));
await ok("admin marks m2 an MMS member for RSVPs", () => admin().doc("users/m2").update({ accountType: "member", membershipStage: "trainee", memberSince: 2026 }));
await ok("an MMS member answers a BMCM activity", () => m2().doc("eventRsvps/2026-12-12-m--rope-work__m2").set(rsvp("m2", { eventId: "2026-12-12-m--rope-work" })));
await ok("member switches to interested", () => m1().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").set(rsvp("m1", { status: "interested" })));
await ok("another member reads the answers", () => m2().collection("eventRsvps").where("eventId", "==", "2026-12-12-nasugbu-trilogy").get());
await no("guest cannot read answers", () => anon().collection("eventRsvps").get());
await no("member cannot answer for someone else", () => m1().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m2").set(rsvp("m2")));
await no("answer must sit under its own id", () => m1().doc("eventRsvps/other__m1").set(rsvp("m1")));
await no("answer rejects an unknown status", () => m1().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").set(rsvp("m1", { status: "maybe" })));
await no("answer rejects extra fields", () => m1().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").set(rsvp("m1", { name: "Ana" })));
await no("member cannot clear someone else's answer", () => m2().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").delete());
await ok("member clears own answer", () => m1().doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").delete());
console.log("Firestore: training participants (members join; calendar editors keep the roster)");
await seed();
await env.withSecurityRulesDisabled((c) => c.firestore().doc("users/m2").update({ accountType: "member" }));
const EV = "2026-12-12-m--rope-work";
const part = (uid, by, extra = {}) => ({ eventId: EV, uid, name: "Ana", addedBy: by, updatedAt: FV.serverTimestamp(), ...extra });
const RETIRED = "2026-12-12-m--retired";
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("contentEntries/participant-training").set(entry("tcom1", "calendar", { status: "published", data: { date: "2026-12-12", course: "bmcm", rosterId: EV } }));
  await db.doc(`eventRosterOwners/${EV}`).set({ entryId: "participant-training" });
  await db.doc("trainingSessionFees/participant-training").set(sessionFeeData);
  await db.doc(`eventRosterOwners/${RETIRED}`).set({ entryId: "old", retired: true });
  await db.doc(`eventParticipants/${RETIRED}__o-1`).set({ eventId: RETIRED, uid: "", name: "Ana", addedBy: "tcom1", updatedAt: new Date() });
});
await no("a member cannot join an unowned roster", () => m2().doc("eventParticipants/2026-12-12-m--unowned__m2").set(part("m2", "m2", { eventId: "2026-12-12-m--unowned" })));
await no("an editor cannot add a trainee to an unowned roster", () => as("tcom1").doc("eventParticipants/2026-12-12-m--unowned__o-99").set(part("", "tcom1", { eventId: "2026-12-12-m--unowned" })));
await no("a member cannot join a retired roster", () => m2().doc(`eventParticipants/${RETIRED}__m2`).set(part("m2", "m2", { eventId: RETIRED })));
await no("an editor cannot add a trainee to a retired roster", () => as("tcom1").doc(`eventParticipants/${RETIRED}__o-2`).set(part("", "tcom1", { eventId: RETIRED })));
await no("an editor cannot change attendance on a retired roster", () => as("tcom1").doc(`eventParticipants/${RETIRED}__o-1`).update({ attended: true, updatedAt: FV.serverTimestamp() }));
await ok("an MMS member joins under their own id", () => m2().doc(`eventParticipants/${EV}__m2`).set(part("m2", "m2")));
await no("self-joining a BMCM roster does not grant private fees", () => m2().doc("trainingSessionFees/participant-training").get());
await no("an account that isn't an MMS member can't join", () => m1().doc(`eventParticipants/${EV}__m1`).set(part("m1", "m1")));
await no("a member can't add someone else", () => m2().doc(`eventParticipants/${EV}__o-1`).set(part("", "m2")));
await ok("TCom adds a walk-in without an account", () => as("tcom1").doc(`eventParticipants/${EV}__o-1`).set(part("", "tcom1", { name: "Walk In" })));
await ok("ExeCom adds a participant", () => as("exec1").doc(`eventParticipants/${EV}__o-2`).set(part("", "exec1")));
await no("participant needs a name", () => as("tcom1").doc(`eventParticipants/${EV}__o-3`).set(part("", "tcom1", { name: " " })));
await no("participant rejects extra fields", () => as("tcom1").doc(`eventParticipants/${EV}__o-3`).set(part("", "tcom1", { email: "x@x.com" })));
await ok("an MMS member reads the names", () => m2().collection("eventParticipants").where("eventId", "==", EV).get());
await no("an account that isn't an MMS member can't read the names", () => m1().collection("eventParticipants").where("eventId", "==", EV).get());
await no("signed-out visitors can't read the names", () => anon().collection("eventParticipants").get());
await ok("a member leaves even with no entry", () => m1().doc(`eventParticipants/${EV}__m1`).delete());
await no("a member can't remove someone else", () => m2().doc(`eventParticipants/${EV}__o-1`).delete());
await ok("TCom adds a member by account", () => as("tcom1").doc(`eventParticipants/${EV}__m1`).set(part("m1", "tcom1", { name: "Juan" })));
const staffTick = (uid, by, extra = {}) => ({ eventId: EV, uid, addedBy: by, updatedAt: FV.serverTimestamp(), ...extra });
const staffDoc = (db, uid, ev = EV) => db.doc(`eventStaffAttendance/${ev}__${uid}`);
await ok("TCom ticks an officer or speaker as attended", () => staffDoc(as("tcom1"), "s1").set(staffTick("s1", "tcom1")));
await ok("ticking again is harmless", () => staffDoc(as("exec1"), "s1").set(staffTick("s1", "exec1")));
await no("staff attendance needs the matching id", () => staffDoc(as("tcom1"), "s2").set(staffTick("s1", "tcom1")));
await no("staff attendance rejects extra fields", () => staffDoc(as("tcom1"), "s2").set(staffTick("s2", "tcom1", { name: "x" })));
await no("staff attendance records who ticked it", () => staffDoc(as("tcom1"), "s2").set(staffTick("s2", "exec1")));
await no("no staff attendance on a retired roster", () => staffDoc(as("tcom1"), "s2", RETIRED).set(staffTick("s2", "tcom1", { eventId: RETIRED })));
await no("a member cannot tick themselves as staff", () => staffDoc(m2(), "m2").set(staffTick("m2", "m2")));
await no("a member cannot untick staff", () => staffDoc(m2(), "s1").delete());
await ok("an MMS member reads staff attendance", () => m2().collection("eventStaffAttendance").where("eventId", "==", EV).get());
await no("a guest account cannot read staff attendance", () => m1().collection("eventStaffAttendance").where("eventId", "==", EV).get());
await ok("TCom unticks staff", () => staffDoc(as("tcom1"), "s1").delete());
await no("an editor cannot create an account participant under a different id", () => as("tcom1").doc(`eventParticipants/${EV}__o-forged`).set(part("m1", "tcom1")));
await env.withSecurityRulesDisabled((c) => c.firestore().doc(`eventParticipants/${EV}__o-mismatch`).set({
  eventId: EV, uid: "m1", name: "Mismatch", addedBy: "tcom1", updatedAt: new Date(), attended: false,
}));
await no("an editor cannot mark attendance for a mismatched account record", () => as("tcom1").doc(`eventParticipants/${EV}__o-mismatch`).update({ attended: true, updatedAt: FV.serverTimestamp() }));
await no("that member can't take an organizer's entry off", () => m1().doc(`eventParticipants/${EV}__m1`).delete());
await ok("TCom removes a participant", () => as("tcom1").doc(`eventParticipants/${EV}__o-1`).delete());
await no("a member can't self-join an event that isn't BMCM", () => m2().doc("eventParticipants/2026-12-12-sportsfest__m2").set(part("m2", "m2", { eventId: "2026-12-12-sportsfest" })));
await no("an entry sits under its own event's id", () => as("tcom1").doc("eventParticipants/2026-12-13-m--other__o-9").set(part("", "tcom1")));
await no("an editor can't move a member's entry to another account", () => as("tcom1").doc(`eventParticipants/${EV}__m2`).set(part("m1", "tcom1")));
await ok("member answers Going on the session", () => m2().doc(`eventRsvps/${EV}__m2`).set(rsvp("m2", { eventId: EV })));
await ok("TCom takes a trainee's Going answer off a BMCM session", () => as("tcom1").doc(`eventRsvps/${EV}__m2`).delete());
await no("TCom can't clear answers on other events", () => as("tcom1").doc("eventRsvps/2026-12-12-nasugbu-trilogy__m1").delete());
await ok("TCom adds a trainee to tick", () => as("tcom1").doc(`eventParticipants/${EV}__o-5`).set(part("", "tcom1", { name: "Cara" })));
await no("a new entry can't start as attended", () => as("tcom1").doc(`eventParticipants/${EV}__o-6`).set(part("", "tcom1", { attended: true })));
await ok("TCom ticks attendance", () => as("tcom1").doc(`eventParticipants/${EV}__o-5`).update({ attended: true, updatedAt: FV.serverTimestamp() }));
await no("TCom can't rename while ticking", () => as("tcom1").doc(`eventParticipants/${EV}__o-5`).update({ attended: true, name: "X", updatedAt: FV.serverTimestamp() }));
await ok("member joins again", () => m2().doc(`eventParticipants/${EV}__m2`).set(part("m2", "m2")));
await ok("TCom ticks the member", () => as("tcom1").doc(`eventParticipants/${EV}__m2`).update({ attended: true, updatedAt: FV.serverTimestamp() }));
await ok("organizer-verified attendance grants private session fees", () => m2().doc("trainingSessionFees/participant-training").get());
await no("a member can't untick their own attendance", () => m2().doc(`eventParticipants/${EV}__m2`).update({ attended: false, updatedAt: FV.serverTimestamp() }));
await ok("pressing Going again keeps the tick", () => m2().doc(`eventParticipants/${EV}__m2`).set({ eventId: EV, uid: "m2", name: "Ana", addedBy: "m2", updatedAt: FV.serverTimestamp() }, { merge: true }));
await no("a member can't delete a session TCom ticked as attended", () => m2().doc(`eventParticipants/${EV}__m2`).delete());
await no("a member can't untick by rewriting", () => m2().doc(`eventParticipants/${EV}__m2`).set(part("m2", "m2", { attended: false })));
const links = (extra = {}) => ({ meetings: [{ date: "2026-12-10", link: "https://meet.example/x" }], resources: [], updatedAt: FV.serverTimestamp(), ...extra });
await ok("TCom posts a session's meeting links", () => as("tcom1").doc(`eventPrivate/${EV}`).set(links()));
await no("a trainee can't post meeting links", () => m2().doc(`eventPrivate/${EV}`).set(links()));
await no("meeting links reject extra fields", () => as("tcom1").doc(`eventPrivate/${EV}`).set(links({ participants: [] })));
await ok("a trainee on the roster reads the meeting links", () => m2().doc(`eventPrivate/${EV}`).get());
await no("someone not on the roster can't read the meeting links", () => as("stranger").doc(`eventPrivate/${EV}`).get());
await no("signed-out visitors can't read the meeting links", () => anon().doc(`eventPrivate/${EV}`).get());
const rec = (extra = {}) => ({ year: "2027", key: "m2", name: "Ana", ready: true, oathEventId: "2027-06-05-oath-taking", updatedBy: "tcom1", updatedAt: FV.serverTimestamp(), ...extra });
await ok("TCom marks a trainee ready and schedules the oath", () => as("tcom1").doc("traineeRecords/2027__m2").set(rec()));
await no("record sits under year and key", () => as("tcom1").doc("traineeRecords/2027__m1").set(rec()));
await no("a member can't write a record", () => m2().doc("traineeRecords/2027__m2").set(rec({ updatedBy: "m2" })));
await no("a member can't read the records", () => m2().collection("traineeRecords").get());
await ok("ExeCom reads the records", () => as("exec1").collection("traineeRecords").where("year", "==", "2027").get());
await ok("TCom ticks oath taken", () => as("tcom1").doc("traineeRecords/2027__m2").set(rec({ oathTaken: true })));
await no("oath taken must be yes or no", () => as("tcom1").doc("traineeRecords/2027__m2").set(rec({ oathTaken: "yes" })));
await ok("TCom records an induction", () => as("tcom1").doc("traineeRecords/2027__m2").set(rec({ inducted: true, inductedAt: "Mt. G2, 2-4 May 2026" })));
await no("inducted must be yes or no", () => as("tcom1").doc("traineeRecords/2027__m2").set(rec({ inducted: "yes" })));
await no("induction note is short", () => as("tcom1").doc("traineeRecords/2027__m2").set(rec({ inducted: true, inductedAt: "x".repeat(201) })));
await ok("a training hike takes officers and an itinerary", () => calendarEntry(as("tcom1"), "tcom1", "hk1", { date: "2026-12-12", kind: "training", hike: "1", officers: "[]", itinerary: "[]" }));
await ok("a calendar entry takes an agenda and speakers", () => calendarEntry(admin(), "admin", "ag1", { date: "2026-12-12", agenda: "[]", speakers: "[]" }));
console.log("Firestore: group chat (committee rooms, admin-made groups)");
await seed();
const chatMsg = (uid, extra = {}) => ({ uid, name: uid, text: "hello", createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp(),
  expireAt: TS.fromMillis(Date.now() + 365 * 86400000), edited: false, removed: false, reactions: {}, ...extra });
const room = (extra = {}) => ({ name: "Pulag team", memberUids: ["m1", "exec1"], createdBy: "admin", updatedAt: FV.serverTimestamp(), ...extra });
await ok("ExeCom member posts in the ExeCom room", () => as("exec1").doc("chatRooms/execom/messages/x1").set(chatMsg("exec1")));
await ok("ExeCom member reads the ExeCom room", () => as("exec1").collection("chatRooms/execom/messages").get());
await no("TCom member cannot read the ExeCom room", () => as("tcom1").collection("chatRooms/execom/messages").get());
await no("plain member cannot post in a committee room", () => m1().doc("chatRooms/tcom/messages/x2").set(chatMsg("m1")));
await no("admin outside a committee cannot read its room", () => admin().collection("chatRooms/execom/messages").get());
await no("cannot post under someone else's name", () => as("exec1").doc("chatRooms/execom/messages/x7").set(chatMsg("exec1", { name: "MMS President" })));
await no("cannot post as someone else", () => as("exec1").doc("chatRooms/execom/messages/x3").set(chatMsg("tcom1")));
await no("message rejects a missing expiry", () => as("exec1").doc("chatRooms/execom/messages/x4").set({ ...chatMsg("exec1"), expireAt: null }));
await no("message rejects preset reactions", () => as("exec1").doc("chatRooms/execom/messages/x5").set(chatMsg("exec1", { reactions: { exec1: "👍" } })));
await no("message rejects empty text", () => as("exec1").doc("chatRooms/execom/messages/x6").set(chatMsg("exec1", { text: "  " })));
await ok("admin makes a group", () => admin().doc("chatRooms/g1").set(room()));
await no("member cannot make a group", () => m1().doc("chatRooms/g2").set(room({ createdBy: "m1" })));
await no("admin cannot make a group named like a committee", () => admin().doc("chatRooms/tcom").set(room()));
await no("group needs two people", () => admin().doc("chatRooms/g3").set(room({ memberUids: ["m1"] })));
await ok("group member reads the group", () => m1().doc("chatRooms/g1").get());
await ok("group member lists their groups", () => m1().collection("chatRooms").where("memberUids", "array-contains", "m1").get());
await no("outsider cannot read the group", () => m2().doc("chatRooms/g1").get());
await ok("plain member in a group posts there", () => m1().doc("chatRooms/g1/messages/y1").set(chatMsg("m1")));
await no("outsider cannot read group messages", () => m2().collection("chatRooms/g1/messages").get());
await no("outsider cannot post in the group", () => m2().doc("chatRooms/g1/messages/y2").set(chatMsg("m2")));
const upd = (fields) => ({ ...fields, updatedAt: FV.serverTimestamp() });
await ok("author edits own message", () => m1().doc("chatRooms/g1/messages/y1").update(upd({ text: "hello!", edited: true })));
await no("someone else cannot edit it", () => as("exec1").doc("chatRooms/g1/messages/y1").update(upd({ text: "nope", edited: true })));
await ok("another member reacts", () => as("exec1").doc("chatRooms/g1/messages/y1").update(upd({ "reactions.exec1": "👍" })));
await no("cannot react for someone else", () => as("exec1").doc("chatRooms/g1/messages/y1").update(upd({ "reactions.m1": "👍" })));
await no("reaction must be from the list", () => as("exec1").doc("chatRooms/g1/messages/y1").update(upd({ "reactions.exec1": "🍕" })));
await ok("member takes their reaction back", () => as("exec1").doc("chatRooms/g1/messages/y1").update(upd({ "reactions.exec1": FV.delete() })));
await no("member cannot remove someone else's message", () => as("exec1").doc("chatRooms/g1/messages/y1").update(upd({ text: "", removed: true })));
await no("admin outside the group cannot read it", () => admin().doc("chatRooms/g1").get());
await no("admin outside the group cannot read its messages", () => admin().collection("chatRooms/g1/messages").get());
await no("admin outside the group cannot remove a message", () => admin().doc("chatRooms/g1/messages/y1").update(upd({ text: "", removed: true })));
await ok("admin adds themselves to the group", () => admin().doc("chatRooms/g1").set(room({ memberUids: ["m1", "exec1", "admin"] })));
await ok("admin in the group removes a message", () => admin().doc("chatRooms/g1/messages/y1").update(upd({ text: "", removed: true })));
await no("author cannot bring back a removed message", () => m1().doc("chatRooms/g1/messages/y1").update(upd({ text: "back", edited: true, removed: false })));
await no("nobody deletes a message outright", () => admin().doc("chatRooms/g1/messages/y1").delete());
await ok("admin deletes the group", () => admin().doc("chatRooms/g1").delete());

console.log("Firestore: sportfest scoreboard (signed-in read, admin write)");
await seed();
const game = { name: "Tug of war", category: "Sports", date: "May 9", status: "completed", gameClass: "B", maxPoints: 20, year: 2026 };
const sfScore = { gameId: "g1", year: 2026, tribe: "Aeta", placement: 1, points: 20 };
await env.withSecurityRulesDisabled(async (c) => {
  await c.firestore().doc("sportfestGames/g1").set(game);
  await c.firestore().doc("sportfestScores/s1").set(sfScore);
});
await no("guest cannot read games", () => anon().doc("sportfestGames/g1").get());
await no("guest cannot read scores", () => anon().collection("sportfestScores").get());
await ok("signed-in member reads games", () => m1().doc("sportfestGames/g1").get());
await ok("signed-in member reads scores", () => m1().collection("sportfestScores").get());
await no("member cannot add a game", () => m1().collection("sportfestGames").add(game));
await no("member cannot change a score", () => m1().doc("sportfestScores/s1").update({ points: 5 }));
await ok("admin adds a game", () => admin().collection("sportfestGames").add(game));
await ok("admin adds a score", () => admin().collection("sportfestScores").add({ ...sfScore, tribe: "Badjao", placement: 2, points: 15 }));
await ok("game accepts Class D with 60 points", () => admin().collection("sportfestGames").add({ ...game, gameClass: "D", maxPoints: 60 }));
await no("game rejects an unknown class", () => admin().collection("sportfestGames").add({ ...game, gameClass: "E" }));
await no("game rejects odd top points", () => admin().collection("sportfestGames").add({ ...game, maxPoints: 7 }));
await no("game rejects a missing name", () => admin().collection("sportfestGames").add({ ...game, name: "" }));
await no("score rejects an unknown tribe", () => admin().collection("sportfestScores").add({ ...sfScore, tribe: "Vikings" }));
await no("score rejects fifth place", () => admin().collection("sportfestScores").add({ ...sfScore, placement: 5 }));
await no("score rejects unknown fields", () => admin().collection("sportfestScores").add({ ...sfScore, extra: 1 }));
await ok("admin deletes a score", () => admin().doc("sportfestScores/s1").delete());

console.log("Announcement links (ADR 0018)");
const annLink = (link) => ({ title: "T", summary: "S", category: "Organization", publishedAt: ts, published: true, link });
await ok("admin links an announcement to a site page", () => admin().doc("announcements/l1").set(annLink("/climbs/c1")));
await no("announcement link to another site denied", () => admin().doc("announcements/l2").set(annLink("https://evil.example")));
await no("protocol-relative link denied", () => admin().doc("announcements/l3").set(annLink("//evil.example")));

console.log("Merch (ADR 0017)");
await seed();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.doc("merch/open").set({ title: "Shirt", description: "Cotton", price: 450, ordersOpen: true, published: true, sizes: ["M"] });
  await db.doc("merch/closed").set({ title: "Cap", description: "", price: 300, ordersOpen: false, published: true });
  await db.doc("merch/late").set({ title: "Old", description: "", price: 100, ordersOpen: true, published: true, orderDeadline: TS.fromMillis(Date.now() - 3 * 864e5) });
  await db.doc("merchOrders/o3").set({ merchId: "open", merchTitle: "Shirt", userId: "m1", email: "m1@x.com", name: "Juan", mobile: "", items: [{ size: "M", qty: 1 }], total: 450, status: "pending", paymentStatus: "unpaid" });
  await db.doc("merchOrders/o4").set({ merchId: "open", merchTitle: "Shirt", userId: "m1", email: "m1@x.com", name: "Juan", mobile: "", items: [{ size: "M", qty: 1 }], total: 450, status: "cancelled", paymentStatus: "submitted" });
  await db.doc("merch/draft").set({ title: "Draft", description: "", price: 1, ordersOpen: true, published: false });
  await db.doc("merchOrders/o1").set({ merchId: "open", merchTitle: "Shirt", userId: "m1", email: "m1@x.com", name: "Juan", mobile: "", items: [{ size: "M", qty: 1 }], total: 450, status: "pending", paymentStatus: "unpaid" });
  await db.doc("merchOrders/o2").set({ merchId: "open", merchTitle: "Shirt", userId: "m1", email: "m1@x.com", name: "Juan", mobile: "", items: [{ size: "M", qty: 1 }], total: 450, status: "pending", paymentStatus: "verified" });
});
const order = (merchId, extra = {}) => ({ merchId, merchTitle: "Shirt", userId: "m1", email: "m1@x.com", name: "Juan", mobile: "0917", items: [{ size: "M", qty: 2 }], total: 900, status: "pending", paymentStatus: "unpaid", createdAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp(), ...extra });
const receipt = { url: "https://firebasestorage.googleapis.com/v0/b/demo/o/merch-receipts%2Fopen%2Fm1%2F1_r.png?alt=media", fileName: "r.png" };
await ok("anyone reads published merch", () => anon().doc("merch/open").get());
await no("draft merch hidden", () => anon().doc("merch/draft").get());
await no("member cannot post merch", () => m1().doc("merch/x").set({ title: "X", description: "", price: 1, ordersOpen: true, published: true }));
await ok("admin posts merch", () => admin().doc("merch/x").set({ title: "X", description: "", price: 1, ordersOpen: true, published: true, sizes: ["S"] }));
await no("merch price must be a whole number", () => admin().doc("merch/y").set({ title: "Y", description: "", price: 1.5, ordersOpen: true, published: true }));
await ok("member orders an open item", () => m1().collection("merchOrders").add(order("open")));
await no("signed-out visitor cannot order", () => anon().collection("merchOrders").add(order("open")));
await no("order for a closed item denied", () => m1().collection("merchOrders").add(order("closed")));
await no("order for a draft item denied", () => m1().collection("merchOrders").add(order("draft")));
await no("order as someone else denied", () => m2().collection("merchOrders").add(order("open")));
await no("order created as paid denied", () => m1().collection("merchOrders").add(order("open", { paymentStatus: "verified" })));
await no("order total below price × qty denied", () => m1().collection("merchOrders").add(order("open", { total: 0 })));
await no("order with zero or negative qty denied", () => m1().collection("merchOrders").add(order("open", { items: [{ size: "M", qty: -1 }], total: -450 })));
await no("order for a size not on sale denied", () => m1().collection("merchOrders").add(order("open", { items: [{ size: "XXL", qty: 2 }] })));
await no("order after the deadline denied", () => m1().collection("merchOrders").add(order("late", { items: [{ size: "M", qty: 1 }], total: 100 })));
await ok("order may carry the payment details", () => m1().collection("merchOrders").add(order("open", { payTo: { name: "MMS", number: "0917", qrUrl: "" } })));
await no("order with extra fields denied", () => m1().collection("merchOrders").add(order("open", { adminNotes: "x" })));
await ok("buyer reads own order", () => m1().doc("merchOrders/o1").get());
await no("other member cannot read the order", () => m2().doc("merchOrders/o1").get());
await no("buyer cannot mark own order paid", () => m1().doc("merchOrders/o1").update({ paymentStatus: "verified" }));
await no("receipt link outside the buyer's folder denied", () => m1().doc("merchOrders/o1").update({ receipt: { url: "https://evil.example/r.png", fileName: "r.png" }, paymentStatus: "submitted" }));
await ok("buyer sends a receipt", () => m1().doc("merchOrders/o1").update({ receipt, paymentStatus: "submitted", paymentSubmittedAt: FV.serverTimestamp(), updatedAt: FV.serverTimestamp() }));
await no("no second receipt while checking", () => m1().doc("merchOrders/o1").update({ receipt, paymentStatus: "submitted" }));
await no("buyer cannot cancel a verified order", () => m1().doc("merchOrders/o2").update({ status: "cancelled", updatedAt: FV.serverTimestamp() }));
await no("buyer cannot cancel once a receipt is in", () => m1().doc("merchOrders/o1").update({ status: "cancelled", updatedAt: FV.serverTimestamp() }));
await no("admin cannot mark a cancelled order paid", () => admin().doc("merchOrders/o4").update({ paymentStatus: "verified" }));
await ok("buyer cancels an unpaid order", () => m1().doc("merchOrders/o3").update({ status: "cancelled", updatedAt: FV.serverTimestamp() }));
await ok("admin verifies", () => admin().doc("merchOrders/o2").update({ paymentStatus: "verified", verifiedBy: "a@x.com" }));
await ok("member uploads own merch receipt", () => sm1().ref("merch-receipts/open/m1/1_r.png").put(png, { contentType: "image/png" }));
await no("other member cannot read a merch receipt", () => sm2().ref("merch-receipts/open/m1/1_r.png").getMetadata());
await no("no upload into another's merch folder", () => sm1().ref("merch-receipts/open/m2/1_r.png").put(png, { contentType: "image/png" }));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
