// An officer's edit of one registration (old EditRegistrationModal): details, member type, services, guests and
// their fee exclusions, fees paid directly. Member type and guests change what is owed, so the delta is shown first.
import type { Doc } from '../lib/firestoreRest';
import { trailOf } from './climbers';
import { expectedFees, type FeeContext } from './feeEngine';
import { cleanGuests, getGuests, type Guest } from './guests';

export interface RegEditForm {
  name: string; mobile: string; ecName: string; ecMobile: string; ecRelationship: string; medicalConditions: string;
  memberType: 'member' | 'joiner'; services: string[]; guests: Guest[]; selfPaidFees: string[];
  joining: boolean; // on a Training but not a trainee: skips Trainees only fees
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const breakdown = (d: Doc) => (Array.isArray(d.feeBreakdown) ? d.feeBreakdown : []) as { label?: string; amount?: unknown; optional?: boolean; selected?: boolean }[];

export function editForm(d: Doc): RegEditForm {
  const ec = (d.emergencyContact ?? {}) as Doc;
  return {
    name: str(d.name), mobile: str(d.mobile), ecName: str(ec.name), ecMobile: str(ec.mobile), ecRelationship: str(ec.relationship),
    medicalConditions: str(d.medicalConditions), memberType: d.memberType === 'member' ? 'member' : 'joiner',
    services: breakdown(d).filter((f) => f.optional && f.selected).map((f) => String(f.label)),
    guests: getGuests(d), selfPaidFees: Array.isArray(d.selfPaidFees) ? d.selfPaidFees.map(String) : [],
    joining: d.staffRole === 'joining',
  };
}

// Only where it changes a fee, and not for officers or speakers, who already skip those lines.
export function canJoinOnly(d: Doc, ctx: FeeContext): boolean {
  const staff = d.staffRole === 'officer' || d.staffRole === 'speaker' || Boolean(ctx.staff?.[str(d.userId)]);
  return Boolean(ctx.training) && !staff && (d.staffRole === 'joining' || ctx.fees.some((f) => f.traineesOnly));
}

function selectedFee(fee: FeeContext['fees'][number], f: RegEditForm): boolean {
  if (fee.isGuestFee) return f.memberType === 'joiner';
  if (fee.optional) return f.services.includes(fee.label);
  return !(f.joining && fee.traineesOnly);
}

// Every fee on today's schedule, with the optional ones from `services`; the guest fee follows member type.
function feeBreakdownFor(d: Doc, ctx: FeeContext, f: RegEditForm) {
  if (!ctx.fees.length) return breakdown(d);
  return ctx.fees.map((fee) => ({
    label: fee.label, amount: fee.amount, optional: fee.optional,
    selected: selectedFee(fee, f),
  }));
}

// Ticking or unticking Joining only: the role, and "nothing to pay" so officers don't chase someone who owes nothing.
function joiningPatch(d: Doc, ctx: FeeContext, f: RegEditForm, edited: Doc): Doc {
  if (f.joining === (d.staffRole === 'joining')) return {};
  const staffRole = f.joining ? 'joining' : '';
  const status = str(d.paymentStatus) || 'unpaid';
  if (status !== 'unpaid' && status !== 'none') return { staffRole };
  const { total, tba } = expectedFees({ id: '', ...d, ...edited, staffRole }, ctx);
  return { staffRole, paymentStatus: total > 0 || tba ? 'unpaid' : 'none' };
}

export function editPatch(d: Doc, ctx: FeeContext, f: RegEditForm, now: unknown) {
  const edited = {
    name: f.name.trim(), mobile: f.mobile.trim(), medicalConditions: f.medicalConditions.trim(),
    emergencyContact: { name: f.ecName.trim(), mobile: f.ecMobile.trim(), relationship: f.ecRelationship.trim() },
    memberType: f.memberType, feeBreakdown: feeBreakdownFor(d, ctx, f), guests: cleanGuests(f.guests), selfPaidFees: f.selfPaidFees, updatedAt: now,
  };
  return { ...edited, ...joiningPatch(d, ctx, f, edited) };
}

// { before, after } totals when the edit changes what is owed; null when it doesn't.
export function feeDelta(id: string, d: Doc, ctx: FeeContext, f: RegEditForm): { before: number; after: number } | null {
  const before = expectedFees({ id, ...d }, ctx).total;
  const after = expectedFees({ id, ...d, ...editPatch(d, ctx, f, null) }, ctx).total;
  return before === after ? null : { before, after };
}

// What an officer can take a guest out of: each trail's fees together, and each other per-person fee.
export function guestFeeUnits(ctx: FeeContext): { key: string; label: string; labels: string[] }[] {
  const units: { key: string; label: string; labels: string[] }[] = [];
  for (const fee of ctx.fees.filter((x) => !x.shareable)) {
    const trail = trailOf(fee.label);
    const unit = trail ? units.find((u) => u.key === trail) : undefined;
    if (unit) unit.labels.push(fee.label);
    else units.push(trail ? { key: trail, label: `${trail} (climbing)`, labels: [fee.label] } : { key: fee.label, label: fee.label, labels: [fee.label] });
  }
  return units;
}
