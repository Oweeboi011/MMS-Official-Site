// Owner 2026-12-30: officers and speakers of a training event register on its linked Training record by themselves,
// when listed on the published event (so they can pay before it) or, if missed, when ticked Attended.
import { FieldValue } from "firebase-admin/firestore";
import { getExpectedTotal, owesNothing } from "../paymentMath.js";

const LISTED = ["open", "closed"];
const text = (v) => (typeof v === "string" ? v.trim() : "");

function rows(json) {
  try {
    const list = JSON.parse(json || "[]");
    return Array.isArray(list) ? list.filter((r) => r && typeof r === "object") : [];
  } catch {
    return [];
  }
}

// The Training record a published, linked training event points at; "" when there is none.
export function linkedRecord(entry) {
  const d = entry?.data ?? {};
  const live = entry?.page === "calendar" && entry.status === "published" && d.kind === "training" && d.removed !== "1";
  return live ? text(d.trainingRecordId) : "";
}

// People with an account, once each; an officer who also speaks is an officer.
export function eventStaff(entry) {
  const people = new Map();
  const add = (r, role) => {
    const uid = text(r.uid);
    if (uid && people.get(uid)?.role !== "officer") people.set(uid, { uid, name: text(r.name), role });
  };
  rows(entry?.data?.speakers).forEach((r) => add(r, "speaker"));
  rows(entry?.data?.officers).forEach((r) => add(r, /speaker/i.test(text(r.role)) ? "speaker" : "officer"));
  return [...people.values()];
}

// Listed now but not in that role before this save, or everyone when the event was just published or linked.
export function newStaff(before, after) {
  const record = linkedRecord(after);
  if (!record) return [];
  const had = linkedRecord(before) === record ? new Set(eventStaff(before).map((p) => `${p.uid} ${p.role}`)) : new Set();
  return eventStaff(after).filter((p) => !had.has(`${p.uid} ${p.role}`));
}

// dueDate: blank once it has passed (someone ticked Attended after the event).
export function amountDueText(reg, climb, dueDate) {
  if (owesNothing(reg, climb)) return "You have nothing to pay.";
  const total = getExpectedTotal(reg, climb);
  if (total <= 0) return "Check My Climbs for the fees.";
  const when = dueDate ? ` before the event, by ${dueDate}` : "";
  return `Please pay ₱${total.toLocaleString("en-PH")}${when}: send your GCash proof from My Climbs.`;
}

// Kept on the registration, so a later committee change never reprices it (sponsored fees, ADR 0027).
const committeesOf = (user) => (Array.isArray(user?.groups) ? user.groups : []);

// Status "none" = nothing to pay, so a speaker never counts as unpaid; a fee added later is still chased.
function registration(climbId, climb, person, user, eventTitle) {
  const committees = committeesOf(user);
  const free = owesNothing({ userId: person.uid, staffRole: person.role, committees }, climb);
  const now = FieldValue.serverTimestamp();
  return {
    climbId, climbTitle: climb.title || "", climbDate: climb.dateLabel || "", climbLocation: climb.location || "",
    userId: person.uid, name: text(user.displayName) || person.name, email: text(user.email).toLowerCase(), mobile: text(user.mobile),
    memberType: user.accountType === "member" ? "member" : "joiner",
    emergencyContact: { name: "", mobile: "", relationship: "" }, medicalConditions: "", experienceLevel: "",
    waiverSigned: false, status: "confirmed", confirmedAt: now, paymentStatus: free ? "none" : "unpaid", amountPaid: null, paymentProofs: [], payments: [],
    adminNotes: `Registered automatically: ${person.role} at ${eventTitle}.`, addedByAdmin: true, autoRegistered: true, staffRole: person.role, ...(committees.length && { committees }),
    createdAt: now, updatedAt: now,
  };
}

function blocker(climb, user, statuses) {
  if (climb?.type !== "training" || !statuses.includes(climb.status) || climb.cancellationStatus === "cancelled") return "record not open";
  const trainee = user?.membershipStage === "trainee" && !user.memberNo; // a member number means full-fledged
  return !user || trainee ? "not staff" : "";
}

// Officer wins over speaker, as in paymentMath; anything else on the registration stays.
function gainsRole(reg, role) {
  return Boolean(reg) && reg.staffRole !== role && reg.staffRole !== "officer" && ["pending", "confirmed", "waitlisted"].includes(reg.status);
}

// Safe to repeat: the claim allows one registration per person. One they made themselves keeps its payments and
// only gains the role, so it is priced as staff; a cancelled one stays cancelled. Trainees enrol and pay as trainees.
export async function registerStaff(db, climbId, person, eventTitle, statuses = LISTED) {
  const climbRef = db.doc(`climbs/${climbId}`);
  const userRef = db.doc(`users/${person.uid}`);
  const claimRef = db.doc(`registrationClaims/${person.uid}/climbs/${climbId}`);
  const feesRef = db.doc(`trainingClimbFees/${climbId}`);
  return db.runTransaction(async (tx) => {
    const [climbSnap, userSnap, claimSnap, feesSnap] = await Promise.all([climbRef, userRef, claimRef, feesRef].map((r) => tx.get(r)));
    const climb = climbSnap.data();
    const user = userSnap.data();
    const no = blocker(climb, user, statuses);
    if (no) return no;
    if (claimSnap.exists) {
      const regRef = db.doc(`registrations/${claimSnap.data().registrationId}`);
      const reg = (await tx.get(regRef)).data();
      if (!gainsRole(reg, person.role)) return "already registered";
      const committees = committeesOf(user);
      tx.update(regRef, { staffRole: person.role, ...(!reg.committees && committees.length && { committees }), updatedAt: FieldValue.serverTimestamp() });
      return "role added";
    }
    const regRef = db.collection("registrations").doc();
    tx.create(regRef, registration(climbId, { ...climb, fees: feesSnap.data()?.fees }, person, user, eventTitle));
    tx.create(claimRef, { registrationId: regRef.id });
    return "registered";
  });
}
