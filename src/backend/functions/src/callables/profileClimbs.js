import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "../shared/admin.js";

const REGISTRATION_LIMIT = 500;
const PAGE_SIZE = 100;
const MAX_CLIMBS = 1000;
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });
const text = (value) => typeof value === "string" ? value.trim() : "";
const millis = (value) => {
  let date = value?.toDate?.();
  if (!date && value instanceof Date) date = value;
  if (!date && typeof value === "string") date = new Date(value);
  return date instanceof Date && Number.isFinite(date.getTime()) ? date.getTime() : 0;
};

function climbOf(doc, uid, joined, noShows, now) {
  const data = doc.data();
  const start = millis(data.startDate);
  const end = millis(data.endDate) || start;
  if (!start || ["draft", "cancelled"].includes(data.status) || data.cancellationStatus === "cancelled" ||
      (data.status !== "completed" && day.format(new Date(end)) >= day.format(now)) || noShows.has(doc.id)) return null;
  const officers = Array.isArray(data.officers) ? data.officers : [];
  const roles = [...new Set(officers.filter((o) => o && (o.uid === uid || o.userId === uid)).map((o) => text(o.role)).filter(Boolean))];
  if (!joined.has(doc.id) && !roles.length) return null;
  return { id: doc.id, title: text(data.title), start, end, dates: text(data.dateLabel), kind: text(data.type), joined: joined.has(doc.id), roles };
}

async function registrationHistory(uid) {
  const registrations = await db.collection("registrations").where("userId", "==", uid)
    .select("climbId", "status", "noShow", "autoRegistered").limit(REGISTRATION_LIMIT + 1).get();
  if (registrations.docs.length > REGISTRATION_LIMIT) throw new HttpsError("resource-exhausted", "Too many registrations to load recent climbs.");
  const joined = new Set();
  const noShows = new Set();
  for (const doc of registrations.docs) {
    const data = doc.data();
    if (data.noShow === true) noShows.add(text(data.climbId));
    else if (data.status === "confirmed" && data.autoRegistered !== true) joined.add(text(data.climbId));
  }
  return { joined, noShows };
}

function cursorIsOlderThanTopTen(results, lastStart) {
  return results.length >= 10 && typeof lastStart?.toDate === "function" && millis(lastStart) < results[9].start;
}

async function hasLegacyDates() {
  const legacy = await db.collection("climbs").where("startDate", ">=", "").limit(1).get();
  return !legacy.empty;
}

async function recentClimbs(uid, joined, noShows) {
  const now = new Date();
  const results = [];
  let cursor;
  let read = 0;
  let legacyDates;
  for (;;) {
    let query = db.collection("climbs").orderBy("startDate", "desc").limit(PAGE_SIZE);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    results.push(...page.docs.map((doc) => climbOf(doc, uid, joined, noShows, now)).filter(Boolean));
    results.sort((a, b) => b.start - a.start || a.id.localeCompare(b.id));
    read += page.docs.length;
    if (page.docs.length < PAGE_SIZE) return { climbs: results.slice(0, 10) };
    cursor = page.docs[page.docs.length - 1];
    const lastStart = cursor.data().startDate;
    if (cursorIsOlderThanTopTen(results, lastStart)) {
      if (legacyDates === undefined) legacyDates = await hasLegacyDates();
      if (!legacyDates) return { climbs: results.slice(0, 10) };
    }
    if (read >= MAX_CLIMBS) throw new HttpsError("resource-exhausted", "Too many climbs to load a complete recent history.");
  }
}

export const getProfileClimbs = onCall(async (request) => {
  if (!request.auth?.uid) throw new HttpsError("unauthenticated", "You must be signed in.");
  const uid = text(request.data?.uid);
  if (!uid || uid.length > 128 || uid.includes("/")) throw new HttpsError("invalid-argument", "uid is required.");
  const { joined, noShows } = await registrationHistory(uid);
  return recentClimbs(uid, joined, noShows);
});
