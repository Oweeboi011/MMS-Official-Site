// The climb doc is public: meeting links, passcodes and phone numbers belong in registrants-only meetings or the
// members-only contacts (security review 2026-12-15, Nasugbu Trilogy Zoom leak).
const MEETING = /zoom\.us|meet\.google\.com|teams\.microsoft\.com|passcode|meeting id/i;
const PH_MOBILE = /(\+?63|\b0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/;

export function privateDetailIn(text: string): string | null {
  if (MEETING.test(text)) return 'a meeting link or passcode';
  if (PH_MOBILE.test(text)) return 'a phone number';
  return null;
}
