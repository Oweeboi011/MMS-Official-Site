import { getFeeItems, getPaymentEntries } from "../paymentMath.js";

// MMS Post Climb Report template fields (header, trail rating, officials, timed itinerary, feedback, photos).
const TEXT = {
  classification: 60, category: 60, trailName: 200, trailClass: 40, kmUp: 20, hrsUp: 20, kmDown: 20, hrsDown: 20,
  days: 20, nights: 20, elevation: 20, positivePoints: 2000, negativePoints: 2000, stravaLink: 300, photosLink: 300,
};
const ROWS = {
  officials: { max: 30, cols: { role: 60, name: 120 } },
  itinerary: { max: 150, cols: { day: 120, time: 20, activity: 200, masl: 20 } },
  people: { max: 300, cols: { name: 120, type: 30, positive: 1000, negative: 1000 } },
};
const LINKS = ["stravaLink", "photosLink"];

const isText = (value, max) => typeof value === "string" && value.length <= max;

function cleanRows(raw, { max, cols }) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > max) return null;
  const rows = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") return null;
    const clean = {};
    for (const [key, limit] of Object.entries(cols)) {
      const value = row[key] ?? "";
      if (!isText(value, limit)) return null;
      clean[key] = value.trim();
    }
    if (Object.values(clean).some(Boolean)) rows.push(clean);
  }
  return rows;
}

function cleanText(raw) {
  const details = {};
  for (const [key, max] of Object.entries(TEXT)) {
    const value = raw[key] ?? "";
    if (!isText(value, max)) return null;
    details[key] = value.trim();
  }
  return LINKS.some((key) => details[key] && !/^https:\/\/\S+$/.test(details[key])) ? null : details;
}

const validKeys = (list) => Array.isArray(list) && list.every((key) => isText(key, 256)) && new Set(list).size === list.length;

// Clean copy of the template fields, or null when any field is the wrong type or too long.
export function closeoutDetailsInput(raw = {}) {
  const source = raw ?? {};
  if (typeof source !== "object" || Array.isArray(source)) return null;
  const details = cleanText(source);
  const preClimb = source.preClimb ?? [];
  if (!details || !validKeys(preClimb)) return null;
  for (const [key, spec] of Object.entries(ROWS)) {
    details[key] = cleanRows(source[key], spec);
    if (!details[key]) return null;
  }
  return { ...details, preClimb };
}

// The climb's saved contacts at filing time, so the filed report keeps them if the sheet changes later.
export function contactsSnapshot(contactsDoc) {
  const rows = Array.isArray(contactsDoc?.contacts) ? contactsDoc.contacts : [];
  const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  return rows.slice(0, 100)
    .map((row) => ({ role: text(row?.role, 60), name: text(row?.name, 120), mobile: text(row?.mobile, 40), notes: text(row?.notes, 300) }))
    .filter((row) => row.name);
}

const cents = (value) => {
  const amount = Number.parseFloat(String(value ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : 0;
};
const paid = (value) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0);

function netReceived(registration, expected) {
  const received = getPaymentEntries(registration).filter((p) => p.status === "verified").reduce((s, p) => s + paid(p.amount), 0);
  const refunds = (Array.isArray(registration.refunds) ? registration.refunds : []).reduce((s, r) => s + paid(r?.amount), 0);
  return Math.min(Math.max(received - refunds, 0), expected);
}

// Financial statement: per fee line expected and collected, and per participant what each line got.
// Partial payments split across a person's fee lines in proportion to their price (as MMS income does).
export function feeStatement(registrations, climb, privateData, counts) {
  const lines = new Map();
  const participants = [];
  const line = (label) => {
    if (!lines.has(label)) lines.set(label, { label, expected: 0, collected: 0 });
    return lines.get(label);
  };
  for (const registration of registrations) {
    const items = getFeeItems(registration, climb, privateData).map((item) => ({ label: String(item.label || "Fee"), amount: cents(item.amount) }));
    const expected = items.reduce((s, item) => s + item.amount, 0);
    const net = netReceived(registration, expected);
    if (!counts(registration) && !net) continue;
    const got = {};
    for (const item of items) {
      const share = expected ? Math.round(net * item.amount / expected) : 0;
      const entry = line(item.label);
      entry.expected += item.amount;
      entry.collected += share;
      got[item.label] = (got[item.label] || 0) + share;
    }
    participants.push({ name: String(registration.name || "Unnamed registrant").slice(0, 120), got });
  }
  const labels = [...lines.keys()];
  return {
    feeLines: labels.map((label) => ({ label, expected: lines.get(label).expected / 100, collected: lines.get(label).collected / 100 })),
    participants: participants.map((p) => ({ name: p.name, amounts: labels.map((label) => (p.got[label] || 0) / 100) })),
  };
}

export function expenseLines(expenses) {
  return (Array.isArray(expenses) ? expenses : [])
    .map((item) => ({ label: String(item?.label ?? "").trim().slice(0, 120), amount: paid(item?.amount) / 100 }))
    .filter((item) => item.label && item.amount > 0); // budget-only lines (nothing spent yet) aren't expenses
}

// Names behind the attendance keys at filing time (registrant, then each guest), for the printed report.
export function rosterSnapshot(registrationDocs) {
  return registrationDocs.flatMap((doc) => {
    const data = doc.data();
    const name = String(data.name || "Unnamed registrant").slice(0, 120);
    const guests = Array.isArray(data.guests) ? data.guests : [];
    return [{ key: doc.id, name }, ...guests.map((guest, index) => ({ key: `${doc.id}:guest:${index}`, name: String(guest?.name || `Guest ${index + 1}`).slice(0, 120) }))];
  });
}
