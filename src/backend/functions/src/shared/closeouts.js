import { getFeeItems, getPaymentEntries } from "../paymentMath.js";

export function mayFileCloseout(user) {
  return user?.role === "admin" || user?.role === "contributor";
}

export async function closeoutRecipients(tx, db, officers) {
  const ids = [...new Set(officers.map((officer) => officer.userId))];
  const valid = ids.filter((id) => typeof id === "string" && id.trim() && !id.includes("/"));
  const accounts = await Promise.all(valid.map((id) => tx.get(db.doc(`users/${id}`))));
  const assigned = valid.filter((_, index) => mayFileCloseout(accounts[index].data()));
  const assignmentMissing = !assigned.length || assigned.length !== ids.length;
  const admins = assignmentMissing
    ? (await tx.get(db.collection("users").where("role", "==", "admin"))).docs.map((doc) => doc.id)
    : [];
  return { assigned, assignmentMissing, admins };
}

const cents = (value) => {
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : 0;
};

function feeCents(value) {
  const amount = Number.parseFloat(String(value ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : 0;
}

function mmsIncomeCollected(registration, climb, privateData) {
  const items = getFeeItems(registration, climb, privateData);
  const expected = items.reduce((sum, item) => sum + feeCents(item.amount), 0);
  const mmsExpected = items
    .filter((item) => item.isGuestFee || item.mmsIncome === true)
    .reduce((sum, item) => sum + feeCents(item.amount), 0);
  if (!expected || !mmsExpected) return 0;
  const received = getPaymentEntries(registration)
    .filter((payment) => payment.status === "verified")
    .reduce((sum, payment) => sum + cents(payment.amount), 0);
  const refunds = (Array.isArray(registration.refunds) ? registration.refunds : [])
    .reduce((sum, refund) => sum + cents(refund?.amount), 0);
  const netReceived = Math.min(Math.max(received - refunds, 0), expected);
  return Math.round(netReceived * mmsExpected / expected) / 100;
}

function closeoutFinancials(registrations, expenses, mmsIncome = 0) {
  const verified = registrations.reduce((sum, registration) =>
    sum + getPaymentEntries(registration)
      .filter((payment) => payment.status === "verified")
      .reduce((subtotal, payment) => subtotal + cents(payment.amount), 0), 0);
  const refunds = registrations.reduce((sum, registration) =>
    sum + (Array.isArray(registration.refunds) ? registration.refunds : [])
      .reduce((subtotal, refund) => subtotal + cents(refund?.amount), 0), 0);
  const costs = (Array.isArray(expenses) ? expenses : [])
    .reduce((sum, expense) => sum + cents(expense?.amount), 0);
  const mmsIncomeCents = cents(mmsIncome);
  const net = verified - refunds - costs - mmsIncomeCents;
  return {
    verifiedCollections: verified / 100,
    refunds: refunds / 100,
    actualExpenses: costs / 100,
    mmsIncome: mmsIncomeCents / 100,
    surplus: Math.max(net, 0) / 100,
    shortfall: Math.max(-net, 0) / 100,
    handoverAmount: Math.max(net, 0) / 100,
  };
}

function timestampMillis(value) {
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  return value && typeof value.toMillis === "function" ? value.toMillis() : 0;
}

function isCloseoutOverdue(closeout, now = Date.now()) {
  const dueAt = timestampMillis(closeout?.dueAt);
  return ["missing", "draft"].includes(closeout?.status) && dueAt > 0 && dueAt < now;
}

export { closeoutFinancials, isCloseoutOverdue, mmsIncomeCollected, timestampMillis };
