// Officer view of one climb's registrations (old Open Climbs shapes; payment logic from its utils/payments.js).
import { csvRows } from '../lib/csv';
import type { Doc } from '../lib/firestoreRest';
import { toMyClimb, type MyClimb } from './myClimbs';
import type { FeeContext } from './feeEngine';

export type EntryStatus = 'submitted' | 'verified' | 'rejected';
interface PaymentEntry { amount: number; proofs: { url: string; fileName: string }[]; status: EntryStatus; note: string; submittedAt: unknown; raw: Doc }

import { getHeadcount } from './guests';
import { REQUIRED_DOCS } from './requiredDocs';

export interface AdminReg extends MyClimb {
  name: string;
  email: string;
  mobile: string;
  memberType: string;
  notes: string;
  payments: PaymentEntry[];
  raw: Doc;
  ctx?: FeeContext; // the climb's fees and sharing groups this row was priced with
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const amountOf = (v: unknown) => {
  const n = Number.parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const statusOf = (v: unknown): EntryStatus => (v === 'verified' || v === 'rejected' ? v : 'submitted');

function entriesOf(d: Doc): PaymentEntry[] {
  return (Array.isArray(d.payments) ? d.payments : []).map((p) => {
    const o = (p ?? {}) as Doc;
    const proofs = (Array.isArray(o.proofs) ? o.proofs : []).map((x) => (x ?? {}) as Doc).filter((x) => str(x.url).startsWith('https://')).map((x) => ({ url: str(x.url), fileName: str(x.fileName) || 'Receipt' }));
    return { amount: amountOf(o.amount), proofs, status: statusOf(o.status), note: str(o.note), submittedAt: o.submittedAt, raw: o };
  });
}

export function toAdminReg(id: string, d: Doc, ctx?: FeeContext): AdminReg {
  return { ...toMyClimb(id, d, ctx), name: str(d.name), email: str(d.email), mobile: str(d.mobile), memberType: str(d.memberType) === 'member' ? 'Member' : 'Guest', notes: str(d.adminNotes), payments: entriesOf(d), raw: d, ctx };
}

export function derivePaymentStatus(entries: { status: EntryStatus }[]): string {
  if (!entries.length) return 'unpaid';
  if (entries.some((e) => e.status === 'submitted')) return 'submitted';
  return entries.some((e) => e.status === 'verified') ? 'verified' : 'rejected';
}

// Reviews one payment; payments, amountPaid and paymentStatus always move together (old buildPaymentPatch).
// One payment, or several in one write (bulk verify): separate writes would each start from the same old list.
export function reviewPayment(reg: AdminReg, index: number | number[], status: 'verified' | 'rejected', reviewer: { name: string; uid: string }, now: unknown) {
  const at = new Date().toISOString(); // serverTimestamp() isn't allowed inside arrays
  const picked = new Set([index].flat());
  const payments = reg.payments.map((e, i) => (picked.has(i) ? { ...e.raw, status, reviewedBy: reviewer.name || reviewer.uid, reviewedAt: at } : e.raw));
  const rolled = rollUp(payments);
  const paymentStatus = rolled.paymentStatus;
  return {
    ...rolled,
    verifiedAt: paymentStatus === 'verified' ? now : null,
    verifiedBy: paymentStatus === 'verified' ? { name: reviewer.name, uid: reviewer.uid } : null,
    updatedAt: now,
  };
}

// Money received outside the app (cash at the jump-off, bank transfer): appended to the history like a member's own
// payment (old RecordPaymentModal), so amountPaid stays a sum of entries. A legacy single payment is folded in first.
export function manualPaymentPatch(reg: AdminReg, amount: number, note: string, verified: boolean, reviewer: { name: string; uid: string }, stamp: unknown, now: unknown) {
  const legacy = !reg.payments.length && amountOf(reg.raw.amountPaid) > 0
    ? [{ amount: amountOf(reg.raw.amountPaid), proofs: [], status: statusOf(reg.raw.paymentStatus), note: 'Earlier payment' }] : [];
  const entry = { amount: round2(amount), proofs: [], submittedAt: stamp, status: verified ? 'verified' : 'submitted', recordedBy: reviewer.name || reviewer.uid, ...(note.trim() ? { note: note.trim().slice(0, 500) } : {}) };
  const rolled = rollUp([...legacy, ...reg.payments.map((p) => p.raw), entry]);
  const done = rolled.paymentStatus === 'verified';
  return { ...rolled, verifiedAt: done ? now : null, verifiedBy: done ? { name: reviewer.name, uid: reviewer.uid } : null, updatedAt: now };
}

export const REG_STATUSES = ['pending', 'confirmed', 'waitlisted', 'cancelled', 'rejected'] as const;
export const isActiveRegistration = (reg: AdminReg) => ['pending', 'confirmed', 'waitlisted'].includes(reg.status);

export function summary(regs: AdminReg[]) {
  const count = (s: string) => regs.filter((r) => r.status === s).reduce((n, r) => n + getHeadcount(r.raw), 0); // people: guests included
  return {
    confirmed: count('confirmed'), pending: count('pending'), waitlisted: count('waitlisted'), cancelled: count('cancelled'),
    toReview: regs.filter((r) => r.payments.some((p) => p.status === 'submitted')).length,
    collected: regs.reduce((sum, r) => sum + r.paid, 0),
  };
}

// Confidential registration export (old app columns). Spreadsheet cells are escaped by csvRows.
const day = (v: unknown) => (v && typeof v === 'object' && 'toDate' in v ? (v as { toDate: () => Date }).toDate().toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' }) : '');
export const CSV_HEADERS = ['#', 'Name', 'Email', 'Mobile', 'Date of Birth', 'Address', 'Experience', 'Type', 'EC Name', 'EC Relationship', 'EC Mobile', 'Medical Conditions', 'Status', 'Payment Status', 'Amount Paid', 'Payment Breakdown', 'Registration Form Uploaded', 'Medical Cert Uploaded', 'Waiver Signed As', 'Waiver Date', 'Registered'];

export function toCsv(regs: AdminReg[]): string {
  const rows = regs.map((r, i) => {
    const d = r.raw;
    const ec = (d.emergencyContact ?? {}) as Doc;
    return [
      i + 1, r.name, r.email, r.mobile, d.dateOfBirth, d.address, d.experienceLevel, r.memberType, ec.name, ec.relationship, ec.mobile, d.medicalConditions,
      r.status, d.paymentStatus, r.paid, r.payments.map((p) => [p.amount, p.status, p.note && `(${p.note})`].filter(Boolean).join(' ')).join('; '),
      r.uploaded.includes('registrationFormUpload') ? 'Yes' : 'No', r.uploaded.includes('medicalCertUpload') ? 'Yes' : 'No',
      d.waiverSignedName, day(d.waiverSignedAt), day(d.createdAt),
    ];
  });
  return csvRows([CSV_HEADERS, ...rows]);
}

export interface WalkIn { uid: string; name: string; mobile: string; email: string; memberType: 'member' | 'joiner'; status: 'confirmed' | 'pending' | 'waitlisted'; cash: string; notes: string }
export const emptyWalkIn = (): WalkIn => ({ uid: '', name: '', mobile: '', email: '', memberType: 'joiner', status: 'confirmed', cash: '', notes: '' });

export function walkInProblem(w: WalkIn): string | null {
  if (!w.name.trim()) return 'Enter the participant’s name.';
  if (w.cash.trim() && amountOf(w.cash) <= 0) return 'Cash received: a peso amount, or leave blank.';
  return null;
}

// Someone added by an officer: old app AddJoinerModal shape, with no account (walk-in) or a picked one (uid; the caller
// writes its registrationClaims doc). Cash handed over is recorded as verified.
export function walkInDoc(climb: { id: string; title: string; dateLabel: string; location: string }, w: WalkIn, recorder: string, now: unknown, stamp: unknown) {
  const cash = amountOf(w.cash);
  const payments = cash > 0 ? [{ amount: cash, proofs: [], submittedAt: stamp, status: 'verified', recordedBy: recorder, note: 'Cash, recorded by an officer' }] : [];
  return {
    climbId: climb.id, climbTitle: climb.title, climbDate: climb.dateLabel, climbLocation: climb.location,
    userId: w.uid || null, name: w.name.trim(), email: w.uid ? w.email.trim().toLowerCase() : w.email.trim(), mobile: w.mobile.trim(), memberType: w.memberType,
    emergencyContact: { name: '', mobile: '', relationship: '' }, medicalConditions: '', experienceLevel: 'beginner',
    waiverSigned: false, status: w.status, paymentStatus: cash > 0 ? 'verified' : 'unpaid', amountPaid: cash > 0 ? cash : null,
    paymentProofs: [], payments, adminNotes: w.notes.trim() || (w.uid ? 'Registered by an officer for this account.' : 'Added by an officer (walk-in), not self-registered.'),
    addedByAdmin: true, createdAt: now, updatedAt: now, ...(w.status === 'confirmed' ? { confirmedAt: now } : {}),
  };
}

// All-registrations search: name, email, mobile or climb.
export function matches(reg: AdminReg, text: string, status: string): boolean {
  const q = text.trim().toLowerCase();
  const hay = [reg.name, reg.email, reg.mobile, reg.title].join(' ').toLowerCase();
  return (!q || hay.includes(q)) && (!status || reg.status === status);
}

// Refunds live apart from `payments` (members append to payments; a refund must never be overwritten by them).
const refundList = (d: Doc) => (Array.isArray(d.refunds) ? d.refunds.map((r) => (r ?? {}) as Doc) : []);
export const refundedTotal = (reg: AdminReg) => refundList(reg.raw).reduce((t, r) => t + amountOf(r.amount), 0);

const cents = (amount: number) => Math.round(amount * 100);
export function receiptTotal(reg: AdminReg, status: EntryStatus) {
  if (!reg.payments.length) {
    return statusOf(reg.raw.paymentStatus) === status ? cents(amountOf(reg.raw.amountPaid)) / 100 : 0;
  }
  return reg.payments.reduce((sum, p) => sum + (p.status === status ? cents(p.amount) : 0), 0) / 100;
}

const netVerifiedCents = (reg: AdminReg) => {
  const verified = cents(receiptTotal(reg, 'verified'));
  return verified - refundList(reg.raw).reduce((sum, r) => sum + cents(amountOf(r.amount)), 0);
};
export const refundableAmount = (reg: AdminReg) => Math.max(0, netVerifiedCents(reg)) / 100;
export const outstandingAfterVerification = (reg: AdminReg) => Math.max(0, cents(reg.total) - netVerifiedCents(reg)) / 100;
// Verified money less refunds above what is owed (TBA totals can't be over); a stored status that disagrees with the payments.
export const overpaidBy = (reg: AdminReg) => (reg.tba ? 0 : Math.max(0, netVerifiedCents(reg) - cents(reg.total)) / 100);
export const statusMismatch = (reg: AdminReg) => reg.payments.length > 0 && reg.paymentStatus !== derivePaymentStatus(reg.payments);

export function refundPatch(reg: AdminReg, amount: number, note: string, recordedBy: string, stamp: unknown, now: unknown) {
  const value = cents(amount);
  if (!Number.isSafeInteger(value) || value < 1) throw new Error('Enter a refund of at least ₱0.01.');
  if (value > netVerifiedCents(reg)) throw new Error('Refund exceeds the remaining verified payment.');
  const refund = { id: `r${Date.now().toString(36)}`, amount: value / 100, proofs: [], refundedAt: stamp, recordedBy, ...(note.trim() ? { note: note.trim().slice(0, 500) } : {}) };
  return { refunds: [...refundList(reg.raw), refund], updatedAt: now };
}

// No-show is a flag, not a status: the registration stays confirmed (old app utils/noShow).
export const noShowPatch = (noShow: boolean, markedBy: string, now: unknown) => ({
  noShow, noShowMarkedBy: noShow ? markedBy : null, noShowMarkedAt: noShow ? now : null, updatedAt: now,
});

// session: training batches (ADR 0020); budget: the planned amount (Finance #12), amount 0 until it's spent.
export interface Expense { label: string; amount: number; session?: string; budget?: number; note?: string }
export const expensesTotal = (items: Expense[]) => items.reduce((t, e) => t + e.amount, 0);
export const budgetTotal = (items: Expense[]) => items.reduce((t, e) => t + (e.budget ?? 0), 0);

// Expense subtotals per training session; untagged lines are the course as a whole. Empty when nothing is tagged.
export function expensesBySession(items: Expense[]): { session: string; total: number }[] {
  if (!items.some((e) => e.session)) return [];
  const by = new Map<string, number>();
  for (const e of items) by.set(e.session || 'Whole course', (by.get(e.session || 'Whole course') ?? 0) + e.amount);
  return [...by].map(([session, total]) => ({ session, total }));
}

// payments + amountPaid + paymentStatus always move together (old buildPaymentPatch).
function rollUp(payments: Doc[]) {
  return {
    payments,
    amountPaid: payments.filter((p) => statusOf(p.status) !== 'rejected').reduce((sum, p) => sum + amountOf(p.amount), 0),
    paymentStatus: derivePaymentStatus(payments.map((p) => ({ status: statusOf(p.status) }))),
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// #153 split (old utils/splitPayment): one GCash payment covered friends on the same climb. Each share moves off the
// payer's entry onto the friend's own history, with the receipt and verdict; both sides carry the same splitId.
export function splitPatches(payer: AdminReg, index: number, shares: { reg: AdminReg; amount: number }[], actor: string, splitId: (i: number) => string) {
  const entry = payer.payments[index];
  if (!entry) throw new Error('That payment no longer exists.');
  if (entry.status === 'rejected') throw new Error('A rejected payment can’t be split.');
  if (entry.raw.paidBy) throw new Error('This payment was split onto this record from someone else’s; it can’t be split again.');
  const parts = shares.map((s, i) => ({ reg: s.reg, amount: round2(s.amount), splitId: splitId(i) })).filter((s) => s.amount > 0);
  if (!parts.length) throw new Error('Choose who else this payment covers and how much.');
  if (parts.some((s) => s.reg.id === payer.id)) throw new Error('A payment can’t be split onto the person who paid it.');
  const moved = round2(parts.reduce((t, s) => t + s.amount, 0));
  if (moved > entry.amount + 0.005) throw new Error(`Only ₱${entry.amount.toLocaleString('en-PH')} is left on this payment to split.`);
  if (entry.status === 'verified' && cents(moved) > netVerifiedCents(payer)) {
    throw new Error('The split would leave too little verified money to cover recorded refunds.');
  }
  const original = (entry.raw.originalAmount as number | undefined) ?? entry.amount;
  const prior = Array.isArray(entry.raw.splitTo) ? (entry.raw.splitTo as Doc[]) : [];
  const payerPayments = payer.payments.map((e, i) => (i !== index ? e.raw : {
    ...e.raw, amount: round2(entry.amount - moved), originalAmount: original,
    splitTo: [...prior, ...parts.map((s) => ({ registrationId: s.reg.id, name: s.reg.name, amount: s.amount, splitId: s.splitId }))],
  }));
  const recipients = parts.map((s) => ({
    id: s.reg.id,
    patch: rollUp([...s.reg.payments.map((p) => p.raw), {
      amount: s.amount, proofs: entry.raw.proofs ?? [], submittedAt: entry.raw.submittedAt ?? null, status: entry.status,
      paidBy: { registrationId: payer.id, name: payer.name, splitId: s.splitId },
      note: `Paid by ${payer.name || 'another registrant'}: part of their ₱${original.toLocaleString('en-PH')} payment`, recordedBy: actor,
    }]),
  }));
  return { payer: rollUp(payerPayments), recipients, moved };
}

// Required documents (per the climb) this registrant hasn't uploaded yet. Unknown climb: nothing is called missing.
export function missingDocs(reg: AdminReg, climb: { requires: Record<string, boolean> } | undefined): string[] {
  if (!climb || reg.status === 'cancelled') return [];
  return REQUIRED_DOCS.filter((d) => climb.requires[d.requiresField] && !reg.uploaded.includes(d.uploadField)).map((d) => d.label);
}

export interface RegFilter { text: string; status: string; climb: string; payment: string; docs: string }
export const NO_FILTER: RegFilter = { text: '', status: '', climb: '', payment: '', docs: '' };
const FILTER_KEYS = Object.keys(NO_FILTER) as (keyof RegFilter)[];

// Filters in the URL so a view can be shared; only values the page offers are read back.
export function readRegFilter(params: URLSearchParams, allowed: Partial<Record<keyof RegFilter, readonly string[]>>): RegFilter {
  return Object.fromEntries(FILTER_KEYS.map((k) => {
    const v = params.get(k) ?? '';
    const options = allowed[k];
    return [k, !options || options.includes(v) ? v : ''];
  })) as unknown as RegFilter;
}
export const writeRegFilter = (f: RegFilter) => Object.fromEntries(FILTER_KEYS.filter((k) => f[k]).map((k) => [k, f[k]]));

const owes = (r: AdminReg) => r.status !== 'cancelled' && (r.total > r.paid || r.tba);

// Payment state as officers act on it: nobody to chase or review when cancelled, or when there is nothing to pay.
export function hasPaymentStatus(r: AdminReg, status: string): boolean {
  if (String(r.raw.paymentStatus ?? 'unpaid') !== status) return false;
  if (status === 'unpaid' && r.paymentLabel === 'Nothing to pay') return false;
  return r.status !== 'cancelled' || !['unpaid', 'submitted'].includes(status);
}

function paymentMatches(r: AdminReg, payment: string): boolean {
  if (!payment) return true;
  if (payment === 'balance_due') return owes(r);
  if (payment === 'overpaid') return overpaidBy(r) > 0;
  if (payment === 'mismatch') return statusMismatch(r);
  return hasPaymentStatus(r, payment);
}

// Search + status (as before) + climb, payment state and "missing required documents" (old app AllRegistrations).
export function filterRegs(regs: AdminReg[], f: RegFilter, climbs: Map<string, { requires: Record<string, boolean> }>): AdminReg[] {
  return regs.filter((r) => matches(r, f.text, f.status)
    && (!f.climb || r.climbId === f.climb)
    && paymentMatches(r, f.payment)
    && (f.docs !== 'missing' || missingDocs(r, climbs.get(r.climbId)).length > 0));
}
