import { getPaymentEntries } from "./paymentMath.js";

const currencyCents = (amount) => {
  const value = typeof amount === "number" ? amount : Number(amount);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0;
};

function requestedCents(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("Enter a refund greater than ₱0.");
  }
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || Math.abs(amount - cents / 100) > 1e-8) {
    throw new Error("Refund amounts can have at most two decimal places.");
  }
  return cents;
}

export function refundPatch(registration, amount, note, id, recordedBy, timestamp, recordedByUid) {
  const refundCents = requestedCents(amount);
  if (typeof note !== "string" || note.length > 500) {
    throw new Error("Refund note must be 500 characters or fewer.");
  }

  const verifiedCents = getPaymentEntries(registration)
    .filter((payment) => payment.status === "verified")
    .reduce((sum, payment) => sum + currencyCents(payment.amount), 0);
  const previousRefundCents = (Array.isArray(registration.refunds) ? registration.refunds : [])
    .reduce((sum, refund) => sum + currencyCents(refund?.amount), 0);
  if (refundCents > Math.max(0, verifiedCents - previousRefundCents)) {
    throw new Error("Refund exceeds the remaining verified payment.");
  }

  const entry = {
    id,
    amount: refundCents / 100,
    refundedAt: timestamp,
    recordedBy,
    ...(recordedByUid && { recordedByUid }),
    ...(note.trim() ? { note: note.trim() } : {}),
  };
  return {
    refunds: [...(Array.isArray(registration.refunds) ? registration.refunds : []), entry],
    updatedAt: timestamp,
  };
}
