// Climb registration: form, checks and the Firestore doc (same shape as mms-open-climbs, so its functions and rules apply).
import { cleanGuests, guestsProblem, type Guest } from './guests';
import { PRIVACY_NOTICE_VERSION } from './privacyNotice';

// shareable: one unit split by a group (porter); guestFreeUpToAge: guests that age or younger skip it (old app fee flags).
export interface FeeItem { label: string; amount: string; note: string; optional: boolean; isGuestFee: boolean; shareable?: boolean; guestFreeUpToAge?: number; requiresMedCert?: boolean; session?: string; traineesOnly?: boolean; speakersPay?: boolean; sponsorTrainees?: boolean; sponsorSpeakers?: boolean; sponsorTcom?: boolean; sponsorExecom?: boolean; sponsoredBy?: string } // session: a training session's fee (ADR 0020); traineesOnly: officers and members joining don't pay; speakersPay: speakers pay it too; sponsor*: who it is covered for (ADR 0027)
export type MemberType = 'member' | 'joiner'; // joiner = guest (CONTEXT.md)

export interface RegistrationForm {
  fullName: string;
  mobile: string;
  dateOfBirth: string;
  address: string;
  ecName: string;
  ecMobile: string;
  ecRelationship: string;
  medicalConditions: string;
  experienceLevel: string;
  memberType: MemberType;
  waiverAgreed: boolean;
  privacyConsent: boolean;
  sigName: string;
  extras: Record<string, boolean>; // optional fees ticked, by label
  travel: { ride: '' | 'van' | 'own' | 'unsure'; fee: string; seats: number }; // how they get there (data/travel)
  guests: Guest[]; // family registered under this account (old app): each takes a slot
}

export const EXPERIENCE_LEVELS = [
  ['beginner', 'Beginner (0–5 climbs)'],
  ['intermediate', 'Intermediate (5–20 climbs)'],
  ['experienced', 'Experienced (20+ climbs)'],
] as const;

export const initialForm = (): RegistrationForm => ({
  fullName: '', mobile: '', dateOfBirth: '', address: '', ecName: '', ecMobile: '', ecRelationship: '', medicalConditions: '',
  experienceLevel: 'beginner', memberType: 'joiner', waiverAgreed: false, privacyConsent: false, sigName: '', extras: {}, travel: { ride: '', fee: '', seats: 0 }, guests: [],
});

export type FormErrors = Partial<Record<keyof RegistrationForm, string>>;

const REQUIRED: [keyof RegistrationForm, string][] = [
  ['fullName', 'Enter your full name.'],
  ['mobile', 'Enter your mobile number.'],
  ['ecName', "Enter your emergency contact's name."],
  ['ecMobile', "Enter your emergency contact's mobile number."],
  ['ecRelationship', 'Enter your relationship to this contact.'],
];

// Field problems that block submitting, in page order.
export function validateRegistration(form: RegistrationForm, startIso = ''): FormErrors {
  const errors: FormErrors = {};
  for (const [key, message] of REQUIRED) if (!String(form[key]).trim()) errors[key] = message;
  if (form.fullName.trim().length > 120) errors.fullName = 'At most 120 characters.';
  if (!form.waiverAgreed) errors.waiverAgreed = 'You must agree to the Waiver and Release of Liability.';
  if (form.sigName.trim().length < 3) errors.sigName = 'Type your full name (at least 3 characters) to sign the waiver.';
  const guests = guestsProblem(form.guests, startIso || undefined);
  if (guests) errors.guests = guests;
  if (!form.privacyConsent) errors.privacyConsent = 'Please agree to the Privacy Notice so we can process your registration.';
  return errors;
}

export interface FeeLine { label: string; amount: string; optional: boolean; selected: boolean }

// Guest fee follows member type (guests owe it, members never); other optional fees follow the ticks.
export function feeLines(fees: FeeItem[], memberType: MemberType, extras: Record<string, boolean>): FeeLine[] {
  return fees.map((f) => {
    let selected = !f.optional;
    if (f.isGuestFee) selected = memberType === 'joiner';
    else if (f.optional) selected = extras[f.label] === true;
    return { label: f.label, amount: f.amount, optional: f.optional, selected };
  });
}

const amountOf = (text: string) => Number.parseFloat(text.replace(/[^0-9.]/g, ''));

export function feeTotal(lines: FeeLine[]): { total: number; tba: boolean } {
  let total = 0;
  let tba = false;
  for (const l of lines.filter((x) => x.selected)) {
    const n = amountOf(l.amount);
    if (Number.isFinite(n)) total += n;
    else tba = true;
  }
  return { total, tba };
}

export interface ClimbRef { id: string; title: string; dateLabel: string; location: string }

// `now` = serverTimestamp(). Status, payment and verification fields are what the rules allow a member to create.
export function buildRegistrationDoc(climb: ClimbRef, user: { uid: string; email: string }, form: RegistrationForm, fees: FeeItem[], now: unknown) {
  const t = (s: string) => s.trim();
  return {
    climbId: climb.id, climbTitle: climb.title, climbDate: climb.dateLabel, climbLocation: climb.location,
    userId: user.uid, email: user.email,
    name: t(form.fullName), mobile: t(form.mobile), dateOfBirth: form.dateOfBirth, address: t(form.address),
    emergencyContact: { name: t(form.ecName), mobile: t(form.ecMobile), relationship: t(form.ecRelationship) },
    medicalConditions: t(form.medicalConditions), experienceLevel: form.experienceLevel, memberType: form.memberType,
    privacyConsentAt: now, privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
    waiverSigned: true, waiverSignedAt: now, waiverSignedName: t(form.sigName),
    paymentProofs: [], payments: [], paymentStatus: 'unpaid', amountPaid: null, paymentSubmittedAt: null,
    feeBreakdown: feeLines(fees, form.memberType, form.extras),
    ...(form.travel.ride ? { travel: form.travel.ride, seatsOffered: form.travel.seats } : {}),
    ...(form.guests.length ? { guests: cleanGuests(form.guests) } : {}),
    status: 'pending', createdAt: now,
  };
}

// Only blank answers are filled, so typing while the account details load is never replaced.
export function prefillForm(form: RegistrationForm, saved: Record<string, unknown>, name = ''): { form: RegistrationForm; filled: boolean } {
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const next = { ...form };
  let filled = false;
  const fill = (key: 'fullName' | 'mobile' | 'dateOfBirth' | 'address' | 'ecName' | 'ecMobile' | 'ecRelationship' | 'medicalConditions') => {
    if (next[key] || !text(saved[key])) return;
    next[key] = text(saved[key]);
    filled = true;
  };
  (['fullName', 'mobile', 'dateOfBirth', 'address', 'ecName', 'ecMobile', 'ecRelationship', 'medicalConditions'] as const).forEach(fill);
  const initial = initialForm();
  if (next.experienceLevel === initial.experienceLevel && EXPERIENCE_LEVELS.some(([k]) => k === saved.experienceLevel)) {
    next.experienceLevel = saved.experienceLevel as string;
    filled = true;
  }
  if (next.memberType === initial.memberType && (saved.memberType === 'member' || saved.memberType === 'joiner')) next.memberType = saved.memberType;
  if (!next.fullName && name.trim()) next.fullName = name.trim();
  return { form: next, filled };
}
