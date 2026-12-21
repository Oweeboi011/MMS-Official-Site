import * as logger from "firebase-functions/logger";
import { onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { requireAdmin } from "../callables/users.js";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { isClimbCancelled } from "../shared/climbStatus.js";
import { withTrainingFees } from "../shared/trainingFees.js";
import { getExpectedTotal, getFeeItems, getPaymentEntries, getRefundedTotal, outstandingAfterVerification } from "../paymentMath.js";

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
const costOf = (items) => (Array.isArray(items) ? items : []).reduce((s, i) => s + (Number(i?.amount) || 0), 0);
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

export function summarizeFinance(climbs, regs, expenses, privates = new Map()) {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) {
      const c = climbs.get(id);
      rows.set(id, { climbId: id, title: String(c?.title ?? "Unknown climb"), date: dateOf(c), cancelled: c ? isClimbCancelled(c) : false, teamLeader: teamLeaderOf(c),
        training: c?.type === "training",
        people: 0, expected: 0, verified: 0, inReview: 0, refunds: 0, expenses: 0, donations: 0, donationsCollected: 0, mmsIncome: 0, outstanding: 0 });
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
      x.outstanding += outstandingAfterVerification(r, expected);
      x.donations += Number(r.donation?.cashPledge) || 0; // for the drive's beneficiary, not the organization's money
      x.mmsIncome += mmsIncomeOf(r, climbs.get(r.climbId), privates.get(r.climbId));
    }
    x.verified += paid(r, "verified");
    x.donationsCollected += donationCollected(r, climbs.get(r.climbId), privates.get(r.climbId));
    x.inReview += paid(r, "submitted");
    x.refunds += getRefundedTotal(r);
  }
  for (const [id, items] of expenses) row(id).expenses = costOf(items);
  for (const x of rows.values()) {
    if (x.training) x.sessions = sessionsOf(climbs.get(x.climbId), regs.filter((r) => r.climbId === x.climbId && LIVE.has(r.status)), expenses.get(x.climbId), privates.get(x.climbId));
  }
  const list = [...rows.values()]
    .map((x) => ({ ...x, net: x.verified - x.refunds - x.expenses - x.donationsCollected }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const totals = Object.fromEntries(["expected", "verified", "inReview", "refunds", "expenses", "outstanding", "net", "donations", "donationsCollected", "mmsIncome"].map((k) => [k, list.reduce((s, x) => s + x[k], 0)]));
  return { climbs: list, totals };
}

// Merch per item (ADR 0017): live orders only; cancelled ones hold no money unless a receipt was verified.
const dayOf = (v) => (v?.toDate ? v.toDate().toISOString().slice(0, 10) : "");
export function summarizeMerch(items, orders) {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) {
      const m = items.get(id);
      rows.set(id, { merchId: id, title: String(m?.title ?? "Unknown item"), date: dayOf(m?.orderDeadline), orders: 0, pieces: 0, expected: 0, verified: 0, inReview: 0 });
    }
    return rows.get(id);
  };
  for (const o of orders) {
    if (!o.merchId) continue;
    const x = row(o.merchId);
    const total = Number(o.total) || 0;
    if (o.paymentStatus === "verified") x.verified += total;
    if (o.status === "cancelled") continue;
    x.orders += 1;
    x.pieces += (Array.isArray(o.items) ? o.items : []).reduce((s, l) => s + (Number(l?.qty) || 0), 0);
    x.expected += total;
    if (o.paymentStatus === "submitted") x.inReview += total;
    if (!x.date) x.date = dayOf(o.createdAt);
  }
  return [...rows.values()].map((x) => ({ ...x, outstanding: Math.max(x.expected - x.verified, 0) })).sort((a, b) => b.date.localeCompare(a.date));
}

// ponytail: reads every registration once a day; filter by climb year if reads near the free quota.
export async function computeFinance(firestore) {
  const [climbsSnap, regsSnap, costsSnap, merchSnap, ordersSnap] = await Promise.all([
    firestore.collection("climbs").get(),
    firestore.collection("registrations").get(),
    firestore.collection("climbExpenses").get(),
    firestore.collection("merch").get(),
    firestore.collection("merchOrders").get(),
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
  );
  return { ...climbs, merch: summarizeMerch(new Map(merchSnap.docs.map((d) => [d.id, d.data()])), ordersSnap.docs.map((d) => d.data())) };
}

async function refresh() {
  const summary = await computeFinance(db);
  await db.doc("financeSummary/current").set({ ...summary, updatedAt: FieldValue.serverTimestamp() });
  logger.info("financeSummary refreshed", { climbs: summary.climbs.length, merch: summary.merch.length });
}

export const refreshFinanceSummary = onSchedule({ schedule: "every day 03:15", timeZone: "Asia/Manila" }, refresh);

// Admins refresh on demand (one full read of registrations), e.g. right after verifying payments.
export const refreshFinanceNow = onCall(async (request) => {
  await requireAdmin(request.auth?.uid);
  await refresh();
  return { ok: true };
});
