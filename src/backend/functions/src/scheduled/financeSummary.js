import * as logger from "firebase-functions/logger";
import { onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { requireAdmin } from "../callables/users.js";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { isClimbCancelled } from "../shared/climbStatus.js";
import { getExpectedTotal, getPaymentEntries, getRefundedTotal } from "../paymentMath.js";

// Money per climb and merch item for BOT, ExeCom and TCom: totals only, no registrant names, so they never need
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

export function summarizeFinance(climbs, regs, expenses) {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) {
      const c = climbs.get(id);
      rows.set(id, { climbId: id, title: String(c?.title ?? "Unknown climb"), date: dateOf(c), cancelled: c ? isClimbCancelled(c) : false, teamLeader: teamLeaderOf(c),
        people: 0, expected: 0, verified: 0, inReview: 0, refunds: 0, expenses: 0, donations: 0 });
    }
    return rows.get(id);
  };
  for (const r of regs) {
    if (!r.climbId) continue;
    const x = row(r.climbId);
    if (LIVE.has(r.status)) {
      x.people += 1;
      x.expected += getExpectedTotal(r, climbs.get(r.climbId));
      x.donations += Number(r.donation?.cashPledge) || 0; // for the drive's beneficiary, not the organization's money
    }
    x.verified += paid(r, "verified");
    x.inReview += paid(r, "submitted");
    x.refunds += getRefundedTotal(r);
  }
  for (const [id, items] of expenses) row(id).expenses = costOf(items);
  const list = [...rows.values()]
    .map((x) => ({ ...x, outstanding: Math.max(x.expected - x.verified, 0), net: x.verified - x.refunds - x.expenses }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const totals = Object.fromEntries(["expected", "verified", "inReview", "refunds", "expenses", "outstanding", "net", "donations"].map((k) => [k, list.reduce((s, x) => s + x[k], 0)]));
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
async function computeFinance(firestore) {
  const [climbsSnap, regsSnap, costsSnap, merchSnap, ordersSnap] = await Promise.all([
    firestore.collection("climbs").get(),
    firestore.collection("registrations").get(),
    firestore.collection("climbExpenses").get(),
    firestore.collection("merch").get(),
    firestore.collection("merchOrders").get(),
  ]);
  const climbs = summarizeFinance(
    new Map(climbsSnap.docs.map((d) => [d.id, d.data()])),
    regsSnap.docs.map((d) => d.data()),
    new Map(costsSnap.docs.map((d) => [d.id, d.data().items])),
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
