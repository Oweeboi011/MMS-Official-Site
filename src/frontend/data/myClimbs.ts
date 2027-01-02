// A member's registrations (old Open Climbs shape) → My Climbs rows.
import type { Doc } from '../lib/firestoreRest';
import { feeTotal, type FeeItem, type FeeLine, type MemberType } from './registration';
import { pledgeInBalance, pledgeOf, type Pledge } from './donations';
import { REQUIRED_DOCS } from './requiredDocs';
import { feeItems, itemLabel, selfPaidItems, sponsoredItems, sumFeeAmounts, type FeeContext, type OwedItem } from './feeEngine';
import { getHeadcount } from './guests';
import { travelOf, type Travel } from './travel';

export interface MyClimb {
  id: string;
  climbId: string;
  title: string;
  date: string;
  status: string;
  statusLabel: string;
  paymentLabel: string;
  total: number;
  tba: boolean;
  paid: number;
  createdAt: number;
  uploaded: string[]; // registration upload fields already holding a file
  receipts: { url: string; fileName: string }[]; // https only
  waiver: { name: string; signedAt: number; location: string } | null;
  pledge: Pledge | null;
  details: Details;
  name: string; // as registered
  pickup: string; // transport pickup point an admin assigned ('' = none)
  travel: Travel;
  vanId: string; // the van an officer put them in ('' = none)
  noShow: boolean; // confirmed but didn't come (admin flag)
  paymentStatus: string;
  fees: FeeLine[]; // the fee lines this registration owes (guests' lines included, shared services split)
  trainingFees?: FeeItem[];
  pricingUnavailable?: boolean;
  selfPaid: FeeLine[]; // fees paid directly to the venue or locals, not owed to MMS
  sponsored: (FeeLine & { by: string })[]; // Training fees covered for them (ADR 0027)
  headcount: number; // the member plus their guests
  participant: MemberType; // member or joiner (guest fee)
  choices: string[]; // optional services ticked (feeBreakdown), changeable before paying
  refunded: number;
  verifiedAt: number;
  payments: { amount: number; status: string; note: string }[];
}

// The fields a member may change after registering (rules: memberIsUpdatingOwnDetails).
export interface Details { mobile: string; ecName: string; ecMobile: string; ecRelationship: string; medicalConditions: string }

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const STATUS: Record<string, string> = {
  pending: 'Pending confirmation', confirmed: 'Confirmed', waitlisted: 'Waitlisted', cancelled: 'Cancelled', rejected: 'Not accepted',
};
const PAYMENT: Record<string, string> = { unpaid: 'Not paid yet', submitted: 'Payment under review', verified: 'Payment verified', rejected: 'Payment not accepted' };
const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

function lines(v: unknown): FeeLine[] {
  return (Array.isArray(v) ? v : []).map((l) => {
    const o = (l ?? {}) as Doc;
    return { label: str(o.label), amount: typeof o.amount === 'number' ? String(o.amount) : str(o.amount), optional: o.optional === true, selected: o.selected !== false };
  });
}

function receiptsOf(v: unknown) {
  return (Array.isArray(v) ? v : []).map((p) => (p ?? {}) as Doc)
    .filter((p) => str(p.url).startsWith('https://'))
    .map((p) => ({ url: str(p.url), fileName: str(p.fileName) || 'Receipt' }));
}

function detailsOf(d: Doc): Details {
  const ec = (d.emergencyContact ?? {}) as Doc;
  return { mobile: str(d.mobile), ecName: str(ec.name), ecMobile: str(ec.mobile), ecRelationship: str(ec.relationship), medicalConditions: str(d.medicalConditions) };
}

export function detailsProblem(x: Details): string | null {
  if (!x.mobile.trim() || !x.ecName.trim() || !x.ecMobile.trim() || !x.ecRelationship.trim()) return 'Mobile and all emergency contact fields are required.';
  return null;
}

const asLine = (i: OwedItem): FeeLine => ({ label: itemLabel(i), amount: i.amount, optional: i.optional, selected: true });

// With the climb's fee context: what is owed today (old app getExpectedTotal); without: the stored snapshot.
function owed(id: string, d: Doc, ctx?: FeeContext) {
  if (!ctx) return { ...feeTotal(lines(d.feeBreakdown)), list: lines(d.feeBreakdown).filter((l) => l.selected), self: [], sponsored: [] };
  const reg = { id, ...d };
  const items = feeItems(reg, ctx);
  return { ...sumFeeAmounts(items), list: items.map(asLine), self: selfPaidItems(reg, ctx).map(asLine), sponsored: sponsoredItems(reg, ctx).map((i) => ({ ...asLine(i), by: i.sponsoredBy ?? '' })) };
}

// Training speakers can owe nothing: no line, no pledge.
function paymentLabelOf(d: Doc, owes: boolean, ctx?: FeeContext): string {
  const status = str(d.paymentStatus) || 'unpaid'; // 'none': registered automatically with nothing to pay
  const free = (status === 'none' || Boolean(ctx?.training && ctx.fees.length)) && !owes;
  return free && ['unpaid', 'none'].includes(status) ? 'Nothing to pay' : PAYMENT[str(d.paymentStatus)] ?? 'Not paid yet';
}

export function toMyClimb(id: string, d: Doc, ctx?: FeeContext): MyClimb {
  const status = str(d.status) || 'pending';
  const money = owed(id, d, ctx);
  const { total: fees, tba } = money;
  const pledge = pledgeOf(d.donation);
  const total = fees + pledgeInBalance(pledge);
  const travel = travelOf(d, ctx?.fees);
  return {
    id, climbId: str(d.climbId), title: str(d.climbTitle) || 'Climb', date: str(d.climbDate),
    status, statusLabel: STATUS[status] ?? status, paymentLabel: paymentLabelOf(d, money.list.length + total > 0, ctx),
    paymentStatus: str(d.paymentStatus) || 'unpaid', fees: money.list, selfPaid: money.self, sponsored: money.sponsored, headcount: getHeadcount(d), participant: d.memberType === 'member' ? 'member' : 'joiner',
    choices: lines(d.feeBreakdown).filter((l) => l.optional && l.selected).map((l) => l.label), verifiedAt: millis(d.verifiedAt),
    refunded: (Array.isArray(d.refunds) ? d.refunds : []).reduce((t: number, r) => t + (Number(((r ?? {}) as Doc).amount) || 0), 0),
    pledge, total, tba, paid: typeof d.amountPaid === 'number' ? d.amountPaid : 0, createdAt: millis(d.createdAt),
    uploaded: REQUIRED_DOCS.map((t) => t.uploadField).filter((f) => d[f] && typeof d[f] === 'object'),
    receipts: receiptsOf(d.paymentProofs),
    details: detailsOf(d),
    name: str(d.name),
    pickup: travel.ride === 'van' ? str(d.pickupPoint) : '', // kept on the record, but the van won't wait for someone driving
    travel,
    vanId: str(d.vanId),
    noShow: d.noShow === true,
    payments: (Array.isArray(d.payments) ? d.payments : []).map((p) => (p ?? {}) as Doc).map((p) => ({ amount: typeof p.amount === 'number' ? p.amount : Number(p.amount) || 0, status: str(p.status) || 'submitted', note: str(p.note) })),
    waiver: d.waiverSigned === true ? { name: str(d.waiverSignedName), signedAt: millis(d.waiverSignedAt), location: str(d.climbLocation) } : null,
  };
}

export const newestFirst = (rows: MyClimb[]) => [...rows].sort((a, b) => b.createdAt - a.createdAt);

// Members may withdraw until the climb is over (old app registrationPolicy); later, an admin handles it.
export const canCancel = (row: MyClimb, climbOver: boolean) => ['pending', 'confirmed', 'waitlisted'].includes(row.status) && !climbOver;

// DRAFT organization-wide refund policy from mms-open-climbs: the windows and percentages are for officers to confirm (#125).
export const draftCancellationPolicy = [
  'To cancel, use Cancel registration here (or message the climb officers).',
  '15 days or more before the climb: full refund of fees paid, less anything already paid out on your behalf (permits, guide or porter fees, bookings).',
  '7 to 14 days before: 50% refund of fees paid, less anything already paid out on your behalf.',
  'Less than 7 days before, or not showing up: no refund.',
  'If MMS cancels or postpones the climb, you can move to the new date or get a full refund of fees not yet spent.',
  'Refunds are sent by GCash within 14 days. Donations are not refundable once handed over.',
];

// Submitted payments reduce what members should send, but aren't verified cash.
export function submittedAmount(row: MyClimb): number {
  if (!row.payments.length) return row.paymentStatus === 'rejected' ? 0 : row.paid;
  return row.payments.reduce((sum, p) => p.status === 'rejected' ? sum : sum + Math.round(p.amount * 100), 0) / 100;
}

export function memberBalance(row: MyClimb): number {
  const net = Math.round(submittedAmount(row) * 100) - Math.round(row.refunded * 100);
  return Math.max(0, Math.round(row.total * 100) - net) / 100;
}

// What the member should do next, in order (old app My Climbs 'next steps').
const LIVE = ['pending', 'confirmed', 'waitlisted'];
const plural = (n: number) => (n === 1 ? '' : 's');

function todo(row: MyClimb, missing: number): string[] {
  const has = (status: string) => row.payments.some((p) => p.status === status);
  return [
    row.status === 'waitlisted' && 'You’re on the waitlist: we’ll tell you if a slot opens.',
    has('submitted') && 'Payment sent: officers will verify it.',
    has('rejected') && (row.pricingUnavailable ? 'A payment was not accepted: check the note.' : 'A payment was not accepted: check the note and send it again.'),
    row.pricingUnavailable && 'Contact an officer for current payment instructions.',
    !row.pricingUnavailable && memberBalance(row) > 0 && row.status !== 'waitlisted' && 'Pay your balance below.',
    missing > 0 && `Upload ${missing} required document${plural(missing)}.`,
  ].filter((s): s is string => Boolean(s));
}

export function nextSteps(row: MyClimb, requiredUploads: string[]): string[] {
  if (!LIVE.includes(row.status)) return [];
  const steps = todo(row, requiredUploads.filter((f) => !row.uploaded.includes(f)).length);
  if (steps.length) return steps;
  return [row.status === 'confirmed' ? 'You’re confirmed. See you at the pre-climb meeting.' : 'All set on your side: officers will confirm your slot.'];
}

// Top of My climbs: active registrations and what is still to send across them (TBA fees flagged, not counted).
export function myClimbsSummary(rows: MyClimb[]) {
  const active = rows.filter((r) => ['pending', 'confirmed', 'waitlisted'].includes(r.status));
  return {
    active: active.length,
    toPay: active.reduce((t, r) => t + Math.round(memberBalance(r) * 100), 0) / 100,
    tba: active.some((r) => r.tba),
  };
}

// #793 R4: where a live registration stands, shown as a 4-step timeline on its My climbs card.
export function progressSteps(row: MyClimb): { label: string; done: boolean }[] {
  if (!LIVE.includes(row.status)) return [];
  const free = row.total <= 0 && !row.tba;
  const verified = row.payments.filter((p) => p.status === 'verified').reduce((t, p) => t + p.amount, 0);
  const sent = free || row.payments.some((p) => p.status === 'submitted' || p.status === 'verified');
  const paid = free || (!row.tba && verified > 0 && verified >= row.total);
  return [
    { label: 'Registered', done: true },
    { label: 'Payment sent', done: sent },
    { label: 'Payment verified', done: paid },
    { label: row.status === 'waitlisted' ? 'Off the waitlist' : 'Confirmed', done: row.status === 'confirmed' },
  ];
}

// #793 R4: the confirmed climber's "Before you go" list: what is done and what isn't, ticked.
export function beforeYouGo(row: MyClimb, docs: { label: string; uploadField: string }[]): { label: string; done: boolean }[] {
  if (row.status !== 'confirmed') return [];
  return [
    { label: row.tba ? 'Paid in full (some fees still TBA)' : 'Paid in full', done: !row.tba && memberBalance(row) <= 0 },
    ...docs.map((d) => ({ label: d.label, done: row.uploaded.includes(d.uploadField) })),
    { label: 'Emergency contact on file', done: Boolean(row.details.ecName.trim() && row.details.ecMobile.trim()) },
  ];
}
