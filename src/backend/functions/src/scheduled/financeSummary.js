import * as logger from "firebase-functions/logger";
import { onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { requireAdmin } from "../callables/users.js";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { isClimbCancelled } from "../shared/climbStatus.js";
import { withTrainingFees } from "../shared/trainingFees.js";
import { getExpectedTotal, getFeeItems, getPaymentEntries, getRefundedTotal, getSponsoredTotal, outstandingAfterVerification } from "../paymentMath.js";

// Money per climb, training (with its sessions) and merch item for BOT, ExeCom and TCom: totals only, no registrant names, so they never need
// registrations access (RA 10173). The team leader (who remits) is already public on the climb page.
const LIVE = new Set(["pending", "confirmed", "waitlisted"]);
const paid = (reg, status) => getPaymentEntries(reg).filter((e) => e.status === status).reduce((s, e) => s + e.amount, 0);
const dateOf = (c) => (c?.startDate?.toDate ? c.startDate.toDate().toISOString().slice(0, 10) : String(c?.date ?? ""));
const leadersAs = (c, role) => (Array.isArray(c?.officers) ? c.officers : []).filter((o) => o?.role === role).map((o) => String(o.name ?? "").trim()).filter(Boolean);
function teamLeaderOf(c) {
  const tl = leadersAs(c, "Team Leader");
  return (tl.length ? tl : leadersAs(c, "Senior Team Leader")).join(", ");
}
const costOf = (items, key = "amount") => (Array.isArray(items) ? items : []).reduce((s, i) => s + (Number(i?.[key]) || 0), 0);
const amountOf = (v) => Number.parseFloat(String(v ?? "").replace(/[^0-9.]/g, "")) || 0;
const sessionOf = (v) => (typeof v === "string" ? v.trim() : "");

// The organization's own income (owner 2026-12-20): guest fees and lines marked mmsIncome (e.g. new members' registration fee).
const mmsIncomeOf = (reg, climb, priv) =>
  getFeeItems(reg, climb, priv).filter((i) => i.isGuestFee || i.mmsIncome === true).reduce((s, i) => s + amountOf(i.amount), 0);

// Donation money paid with fees belongs to the drive's beneficiary (owner 2026-12-21): the donation line's share of what
// was actually received (verified less refunds, capped at what is owed), split across fee lines by price as MMS income is.
function donationCollected(reg, climb, priv) {
  const items = getFeeItems(reg, climb, priv);
  const owed = items.reduce((s, i) => s + amountOf(i.amount), 0);
  const pledge = items.filter((i) => i.isDonation).reduce((s, i) => s + amountOf(i.amount), 0);
  if (!owed || !pledge) return 0;
  const received = Math.min(Math.max(paid(reg, "verified") - getRefundedTotal(reg), 0), owed);
  return Math.round((received * pledge / owed) * 100) / 100;
}

// Training batches (ADR 0020): fees trainees picked and expenses per session; blank session = the whole course.
const listOf = (v) => (Array.isArray(v) ? v : []);
const sessionFees = (climb) => new Map(listOf(climb?.fees).filter((f) => sessionOf(f?.session)).map((f) => [f.label, sessionOf(f.session)]));

function sessionsOf(climb, liveRegs, items, priv) {
  const feeSession = sessionFees(climb);
  const costs = listOf(items);
  if (!feeSession.size && !costs.some((i) => sessionOf(i?.session))) return [];
  const by = new Map();
  const at = (name) => by.get(name) ?? by.set(name, { session: name, fees: 0, expenses: 0 }).get(name);
  for (const l of liveRegs.flatMap((r) => getFeeItems(r, climb, priv))) {
    if (!l.isDonation && feeSession.has(l.label)) at(feeSession.get(l.label)).fees += amountOf(l.amount);
  }
  for (const i of costs) at(sessionOf(i?.session) || "Whole course").expenses += Number(i?.amount) || 0;
  return [...by.values()];
}

// Finance #11: where the team leader's remittance stands, from the Open Climb report (climbCloseouts).
export function handoverOf(closeout) {
  if (!closeout || closeout.status !== "submitted") return closeout?.status === "changes_requested" ? "report sent back" : "no report";
  if (closeout.review?.handoverConfirmedAt) return "handed over";
  if (closeout.review?.status === "approved") return "approved";
  return "report in review";
}

export function summarizeFinance(climbs, regs, expenses, privates = new Map(), closeouts = new Map()) {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) {
      const c = climbs.get(id);
      rows.set(id, { climbId: id, title: String(c?.title ?? "Unknown climb"), date: dateOf(c), cancelled: c ? isClimbCancelled(c) : false, teamLeader: teamLeaderOf(c),
        training: c?.type === "training",
        people: 0, expected: 0, verified: 0, inReview: 0, refunds: 0, expenses: 0, budget: 0, donations: 0, donationsCollected: 0, mmsIncome: 0, sponsored: 0, outstanding: 0,
        handover: handoverOf(closeouts.get(id)) });
    }
    return rows.get(id);
  };
  for (const r of regs) {
    if (!r.climbId) continue;
    const x = row(r.climbId);
    if (LIVE.has(r.status)) {
      x.people += 1;
      const expected = getExpectedTotal(r, climbs.get(r.climbId), privates.get(r.climbId));
      x.expected += expected;
      x.sponsored += getSponsoredTotal(r, climbs.get(r.climbId), privates.get(r.climbId));
      x.outstanding += outstandingAfterVerification(r, expected);
      x.donations += Number(r.donation?.cashPledge) || 0; // for the drive's beneficiary, not the organization's money
      x.mmsIncome += mmsIncomeOf(r, climbs.get(r.climbId), privates.get(r.climbId));
    }
    x.verified += paid(r, "verified");
    x.donationsCollected += donationCollected(r, climbs.get(r.climbId), privates.get(r.climbId));
    x.inReview += paid(r, "submitted");
    x.refunds += getRefundedTotal(r);
  }
  for (const [id, items] of expenses) Object.assign(row(id), { expenses: costOf(items), budget: costOf(items, "budget") });
  for (const x of rows.values()) {
    if (x.training) x.sessions = sessionsOf(climbs.get(x.climbId), regs.filter((r) => r.climbId === x.climbId && LIVE.has(r.status)), expenses.get(x.climbId), privates.get(x.climbId));
  }
  const list = [...rows.values()]
    .map((x) => ({ ...x, net: x.verified - x.refunds - x.expenses - x.donationsCollected }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const totals = Object.fromEntries(["expected", "verified", "inReview", "refunds", "expenses", "outstanding", "net", "donations", "donationsCollected", "mmsIncome", "sponsored"].map((k) => [k, list.reduce((s, x) => s + x[k], 0)]));
  return { climbs: list, totals };
}

// Merch per item (ADR 0017): live orders only; cancelled ones hold no money unless a receipt was verified.
const dayOf = (v) => (v?.toDate ? v.toDate().toISOString().slice(0, 10) : "");
function addPaid(x, o, total) {
  x.verified += total;
  const month = (dayOf(o.verifiedAt) || dayOf(o.createdAt)).slice(0, 7) || "No date";
  x.paidByMonth[month] = (x.paidByMonth[month] ?? 0) + total;
}

// costs (Finance #13): merchCosts lines per item. paidByMonth (Finance #5): verified money by the month it was verified.
export function summarizeMerch(items, orders, costs = new Map()) {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) {
      const m = items.get(id);
      rows.set(id, { merchId: id, title: String(m?.title ?? "Unknown item"), date: dayOf(m?.orderDeadline), orders: 0, pieces: 0, expected: 0, verified: 0, inReview: 0, costs: costOf(costs.get(id)), paidByMonth: {} });
    }
    return rows.get(id);
  };
  for (const o of orders) {
    if (!o.merchId) continue;
    const x = row(o.merchId);
    const total = Number(o.total) || 0;
    if (o.paymentStatus === "verified") addPaid(x, o, total);
    if (o.status === "cancelled") continue;
    x.orders += 1;
    x.pieces += (Array.isArray(o.items) ? o.items : []).reduce((s, l) => s + (Number(l?.qty) || 0), 0);
    x.expected += total;
    if (o.paymentStatus === "submitted") x.inReview += total;
    if (!x.date) x.date = dayOf(o.createdAt);
  }
  return [...rows.values()].map((x) => ({ ...x, outstanding: Math.max(x.expected - x.verified, 0), net: x.verified - x.costs })).sort((a, b) => b.date.localeCompare(a.date));
}

const manilaDayOf = (v) => (v?.toDate ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(v.toDate()) : "");

// Costs of calendar events that aren't climbs (eventExpenses). A deleted event keeps its costs, dated by their last save.
// live: the event has a public page to link to.
export function summarizeEvents(costs, entries) {
  return [...costs].map(([entryId, { items, updatedAt }]) => {
    const entry = entries.get(entryId);
    return { entryId, title: String(entry?.title || (entry ? "Untitled event" : "Deleted event")), date: String(entry?.data?.date || manilaDayOf(updatedAt)), live: entry?.status === "published" && entry.data?.removed !== "1", expenses: costOf(items), budget: costOf(items, "budget") };
  }).filter((x) => x.expenses || x.budget).sort((a, b) => b.date.localeCompare(a.date));
}

// ponytail: reads every registration once a day; filter by climb year if reads near the free quota.
export async function computeFinance(firestore) {
  const [climbsSnap, regsSnap, costsSnap, merchSnap, ordersSnap, merchCostsSnap, closeoutsSnap, eventCostsSnap] = await Promise.all([
    firestore.collection("climbs").get(),
    firestore.collection("registrations").get(),
    firestore.collection("climbExpenses").get(),
    firestore.collection("merch").get(),
    firestore.collection("merchOrders").get(),
    firestore.collection("merchCosts").get(),
    firestore.collection("climbCloseouts").get(),
    firestore.collection("eventExpenses").get(),
  ]);
  const liveClimbIds = new Set(regsSnap.docs.map((d) => d.data()).filter((r) => LIVE.has(r.status)).map((r) => r.climbId));
  const priced = await Promise.all(climbsSnap.docs.map(async (d) => {
    const climb = d.data();
    return [d.id, liveClimbIds.has(d.id) ? await withTrainingFees(firestore, d.id, climb) : climb];
  }));
  const sharedClimbs = priced.filter(([id, climb]) => liveClimbIds.has(id) && listOf(climb.fees).some((fee) => fee?.shareable));
  const privateSnaps = await Promise.all(sharedClimbs.map(([id]) => firestore.doc(`climbPrivate/${id}`).get()));
  const climbs = summarizeFinance(
    new Map(priced),
    regsSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    new Map(costsSnap.docs.map((d) => [d.id, d.data().items])),
    new Map(privateSnaps.filter((d) => d.exists).map((d) => [d.id, d.data()])),
    new Map(closeoutsSnap.docs.map((d) => [d.id, d.data()])),
  );
  const entrySnaps = await Promise.all(eventCostsSnap.docs.map((d) => firestore.doc(`contentEntries/${d.id}`).get()));
  const events = summarizeEvents(new Map(eventCostsSnap.docs.map((d) => [d.id, d.data()])), new Map(entrySnaps.filter((d) => d.exists).map((d) => [d.id, d.data()])));
  const eventCosts = events.reduce((s, x) => s + x.expenses, 0);
  const totals = { ...climbs.totals, expenses: climbs.totals.expenses + eventCosts, net: climbs.totals.net - eventCosts };
  return { climbs: climbs.climbs, totals, events, merch: summarizeMerch(new Map(merchSnap.docs.map((d) => [d.id, d.data()])), ordersSnap.docs.map((d) => d.data()), new Map(merchCostsSnap.docs.map((d) => [d.id, d.data().items]))) };
}

async function refresh() {
  const summary = await computeFinance(db);
  await db.doc("financeSummary/current").set({ ...summary, updatedAt: FieldValue.serverTimestamp() });
  logger.info("financeSummary refreshed", { climbs: summary.climbs.length, events: summary.events.length, merch: summary.merch.length });
}

export const refreshFinanceSummary = onSchedule({ schedule: "every day 03:15", timeZone: "Asia/Manila" }, refresh);

// Admins refresh on demand (one full read of registrations), e.g. right after verifying payments.
export const refreshFinanceNow = onCall(async (request) => {
  await requireAdmin(request.auth?.uid);
  await refresh();
  return { ok: true };
});
