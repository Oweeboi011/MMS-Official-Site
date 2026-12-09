// Guests a member registers under their own account (old app utils/guests.js, ported as is): each takes a seat and
// owes per-person fees, except fees an admin took off them and fees free up to an age (`guestFreeUpToAge`).
import type { FeeItem } from './registration';

export interface Guest { name: string; dateOfBirth?: string; age?: number; relationship?: string; excludedFees?: string[] }
type Reg = { guests?: unknown };

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIso(value: unknown): { y: number; mo: number; d: number } | null {
  const m = ISO.exec(String(value ?? ''));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? { y, mo, d } : null;
}

// Whole years old on `onIso`; null for a missing, malformed or future birthdate.
export function ageOn(dateOfBirth: unknown, onIso: string): number | null {
  const dob = parseIso(dateOfBirth);
  const on = parseIso(onIso);
  if (!dob || !on) return null;
  let age = on.y - dob.y;
  if (on.mo < dob.mo || (on.mo === dob.mo && on.d < dob.d)) age -= 1;
  return age >= 0 ? age : null;
}

export const getGuests = (reg: Reg | null | undefined): Guest[] => (Array.isArray(reg?.guests) ? (reg.guests as Guest[]) : []);
export const getHeadcount = (reg: Reg | null | undefined) => 1 + getGuests(reg).length;
// A confirmed registration fills a seat per person; other statuses count once (old seatsFor).
export const seatsFor = (reg: Reg & { status?: unknown }) => (reg.status === 'confirmed' ? getHeadcount(reg) : 1);

const validAge = (age: unknown): age is number => Number.isInteger(age) && (age as number) >= 0 && (age as number) <= 120;
const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

// Age on the climb's first day (YYYY-MM-DD); an admin may record just an age instead of a birthdate.
function guestAge(guest: Guest, startIso: string): number | null {
  if (parseIso(guest.dateOfBirth)) return ageOn(guest.dateOfBirth, startIso || todayIso());
  return validAge(guest.age) ? guest.age : null;
}

const isExcluded = (guest: Guest, label: string) => Array.isArray(guest.excludedFees) && guest.excludedFees.includes(label);

// Whether `guest` owes `fee`; `memberAvails`: the member ticked it (optional services only). Shared services are units.
export function guestOwesFee(guest: Guest, fee: FeeItem, startIso: string, memberAvails: boolean): boolean {
  if (fee.shareable || isExcluded(guest, fee.label)) return false;
  if (fee.optional && !fee.isGuestFee && !memberAvails) return false;
  const freeUpTo = Number.parseFloat(String(fee.guestFreeUpToAge ?? ''));
  if (!Number.isFinite(freeUpTo)) return true;
  const age = guestAge(guest, startIso);
  return age === null || age > freeUpTo; // an unknown age can't earn the exemption
}
