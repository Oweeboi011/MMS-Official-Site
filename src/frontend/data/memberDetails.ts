// #78 "My details" (memberDetails/{uid}: private to the member and admins). Limits mirror firestore.rules.
// No free-text BMC batch any more: Batch (year) is set by admins under Membership. Old values stay, unshown.
type Doc = Record<string, unknown>;

export const LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['experienced', 'Experienced']] as const;
// The Four Tribes of the annual Sportsfest (site: Training → Sportsfest).
export const TRIBES = [['aeta', 'Aeta'], ['badjao', 'Badjao'], ['mangyan', 'Mangyan'], ['tasaday', 'Tasaday']] as const;

export interface Details {
  fullName: string; nickname: string; mobile: string; dateOfBirth: string; address: string; experienceLevel: string; medicalConditions: string;
  ecName: string; ecMobile: string; ecRelationship: string; tribe: string;
}

export const MAX = { fullName: 120, nickname: 60, mobile: 40, dateOfBirth: 20, address: 300, medicalConditions: 2000, ecName: 120, ecMobile: 40, ecRelationship: 60 } as const;
export const EMPTY: Details = { fullName: '', nickname: '', mobile: '', dateOfBirth: '', address: '', experienceLevel: '', medicalConditions: '', ecName: '', ecMobile: '', ecRelationship: '', tribe: '' };

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const oneOf = (v: unknown, options: readonly (readonly [string, string])[]) => (options.some(([k]) => k === v) ? (v as string) : '');

export function toDetails(d: Doc | undefined): Details {
  if (!d) return EMPTY;
  return {
    fullName: str(d.fullName), nickname: str(d.nickname), mobile: str(d.mobile), dateOfBirth: str(d.dateOfBirth), address: str(d.address), medicalConditions: str(d.medicalConditions),
    ecName: str(d.ecName), ecMobile: str(d.ecMobile), ecRelationship: str(d.ecRelationship),
    experienceLevel: oneOf(d.experienceLevel, LEVELS), tribe: oneOf(d.tribe, TRIBES),
  };
}

export function validate(d: Details): string {
  const tooLong = (Object.keys(MAX) as (keyof typeof MAX)[]).find((k) => d[k].trim().length > MAX[k]);
  return tooLong ? `Too long: ${tooLong} (max ${MAX[tooLong]} characters).` : '';
}

export function missingRegistrationDetails(d: Details): string[] {
  return [
    !d.fullName.trim() && 'full name',
    !d.mobile.trim() && 'mobile number',
    !d.ecName.trim() && 'emergency contact name',
    !d.ecMobile.trim() && 'emergency contact mobile',
    !d.ecRelationship.trim() && 'emergency contact relationship',
  ].filter((field): field is string => typeof field === 'string');
}

// Fields a climb registration needs; blank ones are tagged on the profile form.
export const REGISTRATION_FIELDS: readonly (keyof Details)[] = ['fullName', 'mobile', 'ecName', 'ecMobile', 'ecRelationship'];
export const neededBlank = (d: Details, k: keyof Details) => REGISTRATION_FIELDS.includes(k) && !d[k].trim();
export const detailsChanged = (a: Details, b: Details) => (Object.keys(a) as (keyof Details)[]).some((k) => a[k].trim() !== b[k].trim());

// Trimmed values; a blank answer comes back as null so the service can delete the field (rules reject '' for the choices).
export function toPatch(d: Details): Record<string, string | null> {
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim() || null]));
}

// Fields officers rely on for an emergency; shown as a gentle nudge, never a block.
export const missingEmergency = (d: Details) => !d.ecName.trim() || !d.ecMobile.trim();
