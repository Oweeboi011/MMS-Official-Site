// Payment and fee math for the Cloud Functions side.
//
// This deliberately mirrors `src/utils/payments.js` and
// `src/utils/registrationFees.js` from the frontend. The two can't share a
// module — the frontend is ESM built by Vite, Functions is CommonJS on
// Node — so the rules are restated here. Keep them in step: a registrant's
// balance must mean the same thing in the admin table and in the reminder
// that chases them for it.

import { guestOwesFee } from "./shared/guests.js";

function parseAmount(amount) {
  const n = parseFloat(String(amount).replace(/[^0-9.]/g, ""));
  return isNaN(n) ? 0 : n;
}

function hasPaymentHistory(reg) {
  return Array.isArray(reg && reg.payments) && reg.payments.length > 0;
}

function getPaymentEntries(reg) {
  if (hasPaymentHistory(reg)) {
    return reg.payments.map((p) => ({
      amount: parseAmount(p && p.amount),
      status: ["submitted", "verified", "rejected"].includes(p && p.status)
        ? p.status
        : "submitted",
    }));
  }
  const amount = parseAmount(reg && reg.amountPaid);
  if (!amount) return [];
  return [
    {
      amount,
      status: ["submitted", "verified", "rejected"].includes(
        reg && reg.paymentStatus,
      )
        ? reg.paymentStatus
        : "submitted",
    },
  ];
}

// What counts toward the balance — rejected payments don't.
function getCountedTotal(reg) {
  return getPaymentEntries(reg)
    .filter((e) => e.status !== "rejected")
    .reduce((sum, e) => sum + e.amount, 0);
}

// Money an admin sent back to the registrant — it comes off what they've
// paid. Mirrors getRefundedTotal in src/utils/payments.js.
function getRefundedTotal(reg) {
  return (Array.isArray(reg && reg.refunds) ? reg.refunds : []).reduce(
    (sum, r) => sum + parseAmount(r && r.amount),
    0,
  );
}

// The fee items a registrant owes, priced at the climb's *current* amounts.
// Required fees always count; optional ones only when they selected them,
// with the guest fee auto-applying to joiners.
// No fee list on the climb: what the registrant saved when they signed up.
function savedFees(reg) {
  return Array.isArray(reg && reg.feeBreakdown) ? reg.feeBreakdown.filter((f) => f.selected) : [];
}

const hasFeeLines = (climb) => Array.isArray(climb?.fees) && climb.fees.length > 0;

function sharedFee(fee, reg, priv) {
  const groups = priv?.serviceGroups?.[fee.label];
  if (!fee.shareable || !reg.id || !Array.isArray(groups)) return fee;
  const group = groups.map((g) => Array.isArray(g) ? g : g?.ids).find((ids) => Array.isArray(ids) && ids.includes(reg.id));
  const amount = parseFloat(String(fee.amount ?? "").replace(/[^0-9.]/g, ""));
  if (!group || group.length <= 1 || !Number.isFinite(amount)) return fee;
  const cents = Math.round(amount * 100);
  const share = Math.floor(cents / group.length) + (group.indexOf(reg.id) < cents % group.length ? 1 : 0);
  return { ...fee, amount: String(share / 100) };
}

// Training officers (listed on the record by account) skip trainees-only lines;
// speakers (role naming "speaker") pay only speakersPay lines. Mirrors feeEngine.ts.
// reg.staffRole: listed on a linked session (shared/staffRegistration.js), or "joining": a member, not a trainee.
function staffRole(reg, climb) {
  if (!climb || climb.type !== "training" || !reg) return null;
  const listed = reg.userId && Array.isArray(climb.officers) ? climb.officers : [];
  const roles = listed.filter((o) => o && o.uid === reg.userId).map((o) => (/speaker/i.test(String(o.role ?? "")) ? "speaker" : "officer"));
  if (!roles.length) return ["officer", "speaker", "joining"].includes(reg.staffRole) ? reg.staffRole : null;
  return roles.includes("officer") ? "officer" : "speaker";
}

// On a Training, no fee line to pay (by role, or all sponsored): never reminded, never counted as unpaid.
function owesNothing(reg, climb, priv) {
  return climb?.type === "training" && Array.isArray(climb.fees) && climb.fees.length > 0 && getFeeItems(reg, climb, priv).length === 0;
}

function staffOwes(fee, role) {
  if (!role || fee.optional) return true;
  if (fee.traineesOnly) return false;
  return role !== "speaker" || fee.speakersPay === true;
}

// Covered for the person's part in the Training, or for a committee saved on the registration. Mirrors feeEngine.ts.
function isSponsored(fee, reg, climb) {
  if (climb?.type !== "training" || fee.isGuestFee) return false;
  const role = staffRole(reg, climb);
  const committees = Array.isArray(reg.committees) ? reg.committees : [];
  return (!role && fee.sponsorTrainees === true) || (role === "speaker" && fee.sponsorSpeakers === true) ||
    (fee.sponsorTcom === true && committees.includes("tcom")) || (fee.sponsorExecom === true && committees.includes("execom"));
}

// The registrant's own lines, sponsored ones included; guests' lines are never sponsored.
function memberFees(reg, climb) {
  if (!hasFeeLines(climb)) return savedFees(reg);
  const role = staffRole(reg, climb);
  return climb.fees.filter((fee) => {
    if (fee.isGuestFee) return reg.memberType === "joiner" && (!role || role === "joining");
    if (!staffOwes(fee, role)) return false;
    return !fee.optional || Boolean((reg.feeBreakdown || []).find((f) => f.label === fee.label)?.selected);
  });
}

// What sponsors cover on one registration: forgone, so neither collected nor outstanding.
function getSponsoredTotal(reg, climb, priv) {
  return memberFees(reg, climb).filter((fee) => isSponsored(fee, reg, climb))
    .reduce((sum, fee) => sum + parseAmount(sharedFee(fee, reg, priv).amount), 0);
}

function getFeeItems(reg, climb, priv) {
  const fees = memberFees(reg, climb).filter((fee) => !isSponsored(fee, reg, climb));
  const stored = (label) => (reg.feeBreakdown || []).find((f) => f.label === label);
  const guestItems = hasFeeLines(climb) && Array.isArray(reg?.guests)
    ? reg.guests.flatMap((g) => climb.fees.filter((fee) => guestOwesFee(g, fee, climb, Boolean(stored(fee.label)?.selected))))
    : [];
  const donation = getDonationFeeItem(reg, climb);
  const all = [...fees.map((fee) => sharedFee(fee, reg, priv)), ...guestItems, ...(donation ? [donation] : [])];
  // Fees the party pays the venue or locals directly aren't owed to MMS.
  const own = Array.isArray(reg?.selfPaidFees) ? reg.selfPaidFees : [];
  return own.length ? all.filter((item) => !own.includes(item.label)) : all;
}

// A cash donation pledge the member chose to send with their GCash payment
// is owed alongside the fees. Mirrors getDonationFeeItem in
// src/utils/donations.js.
function getDonationFeeItem(reg, climb) {
  const pledge = reg && reg.donation;
  if (!climb || !climb.donationDrive || !climb.donationDrive.enabled) return null;
  if (!pledge || !pledge.payWithFees) return null;
  const amount = Number(pledge.cashPledge) || 0;
  if (amount <= 0) return null;
  return {
    label: `Donation — ${climb.donationDrive.beneficiary || "outreach"}`,
    amount,
    isDonation: true,
  };
}

function getExpectedTotal(reg, climb, priv) {
  return getFeeItems(reg, climb, priv).reduce(
    (sum, item) => sum + parseAmount(item.amount),
    0,
  );
}

// Remaining balance. Zero when they're square, or when the climb's fees
// aren't known well enough to say (no schedule and no snapshot) — the
// reminder should stay quiet rather than chase a number it can't compute.
function getOutstanding(reg, climb, priv) {
  const expected = getExpectedTotal(reg, climb, priv);
  if (expected <= 0) return 0;
  return Math.max(
    expected - (getCountedTotal(reg) - getRefundedTotal(reg)),
    0,
  );
}

function outstandingAfterVerification(reg, expected) {
  const cents = (amount) => Math.round(amount * 100);
  const verified = getPaymentEntries(reg).reduce((sum, p) => sum + (p.status === "verified" ? cents(p.amount) : 0), 0);
  const refunded = (Array.isArray(reg.refunds) ? reg.refunds : []).reduce((sum, r) => sum + cents(parseAmount(r?.amount)), 0);
  return Math.max(cents(expected) - verified + refunded, 0) / 100;
}

export {
  getPaymentEntries,
  getCountedTotal,
  getExpectedTotal,
  getFeeItems,
  getOutstanding,
  getRefundedTotal,
  outstandingAfterVerification,
  getSponsoredTotal,
  owesNothing,
};
