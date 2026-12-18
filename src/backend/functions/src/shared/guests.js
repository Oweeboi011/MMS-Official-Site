// Server mirror of src/frontend/data/guests.ts (old app shared/guests.js). Guests are family a member registers
// under their account: each takes a seat and owes per-person fees, except where `guestFreeUpToAge` exempts the young.

export function regHeadcount(reg) {
  return 1 + (Array.isArray(reg?.guests) ? reg.guests.length : 0);
}

function parseIso(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? { y, mo, d } : null;
}

const manilaIso = (date) => date.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

function climbStartIso(climb) {
  const raw = climb?.startDate;
  if (typeof raw === "string") return parseIso(raw) ? raw : "";
  const date = raw?.toDate ? raw.toDate() : null;
  return date && !isNaN(date.getTime()) ? manilaIso(date) : "";
}

function ageOn(dateOfBirth, onIso) {
  const dob = parseIso(dateOfBirth);
  const on = parseIso(onIso);
  if (!dob || !on) return null;
  const age = on.y - dob.y - (on.mo < dob.mo || (on.mo === dob.mo && on.d < dob.d) ? 1 : 0);
  return age >= 0 ? age : null;
}

function guestAge(guest, climb) {
  if (parseIso(guest?.dateOfBirth)) return ageOn(guest.dateOfBirth, climbStartIso(climb) || manilaIso(new Date()));
  return Number.isInteger(guest?.age) && guest.age >= 0 && guest.age <= 120 ? guest.age : null;
}

// The age up to which guests skip a fee; null when the fee has no such rule.
function freeAge(fee) {
  const v = fee.guestFreeUpToAge;
  return v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
}

export function guestOwesFee(guest, fee, climb, memberAvails) {
  if (fee.shareable) return false;
  if (Array.isArray(guest?.excludedFees) && guest.excludedFees.includes(fee.label)) return false;
  if (fee.optional && !fee.isGuestFee && !memberAvails) return false;
  const freeUpTo = freeAge(fee);
  if (freeUpTo === null) return true;
  const age = guestAge(guest, climb);
  return age === null || age > freeUpTo;
}
