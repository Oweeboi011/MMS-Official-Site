import type { FeeItem } from './registration';

// A climb's fees mix three kinds of line (old app feeSummary): required (everyone), optional (only if availed) and the
// guest fee (joiners only). The headline total is the required fees only; TBA lines are flagged, never counted as 0.
const amountOf = (text: string): number | null => {
  const n = parseFloat(text.replace(/[^0-9.]/g, ''));
  return Number.isNaN(n) ? null : n;
};

// Sum of estimates such as expected expenses; blank or TBA amounts add nothing.
export const amountTotal = (amounts: string[]): number => amounts.reduce((sum, a) => sum + (amountOf(a) ?? 0), 0);

export const pesoLabel = (text: string): string => {
  const n = amountOf(text);
  return n === null ? text || 'TBA' : `₱${n.toLocaleString('en-PH')}`;
};

export function feeModel(items: FeeItem[]) {
  const guest = items.find((f) => f.isGuestFee) ?? null;
  const required = items.filter((f) => !f.isGuestFee && !f.optional);
  const optional = items.filter((f) => !f.isGuestFee && f.optional);
  const amounts = required.map((f) => amountOf(f.amount));
  const total = amounts.reduce<number>((sum, n) => sum + (n ?? 0), 0);
  const traineesOnly = required.filter((f) => f.traineesOnly).reduce((sum, f) => sum + (amountOf(f.amount) ?? 0), 0);
  return {
    required, optional, guest, total,
    // Training: trainees pay `total`; members joining skip trainees-only lines.
    memberTotal: total - traineesOnly,
    hasTraineesOnly: required.some((f) => f.traineesOnly),
    hasTba: amounts.some((n) => n === null),
    hasAmount: amounts.some((n) => n !== null),
  };
}

// A batch's fee lines tagged with one calendar session (ADR 0020), matched by title ignoring case and spacing.
export const sessionKey = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
export const sessionFees = (items: FeeItem[], session: string): FeeItem[] => items.filter((f) => f.session && sessionKey(f.session) === sessionKey(session));

// A climb document's `fees` array as fee items (label required; a blank amount is TBA).
export function feeItemsFromDoc(fees: unknown): FeeItem[] {
  return (Array.isArray(fees) ? fees : []).map((f) => (f ?? {}) as Record<string, unknown>).filter((f) => typeof f.label === 'string' && f.label).map((f) => ({
    label: String(f.label), amount: String(f.amount ?? '').trim() || 'TBA', note: typeof f.note === 'string' ? f.note : '', optional: f.optional === true, isGuestFee: f.isGuestFee === true,
    ...(f.shareable === true && { shareable: true }),
    ...(f.requiresMedCert === true && { requiresMedCert: true }),
    ...(f.traineesOnly === true && { traineesOnly: true }),
    ...(f.speakersPay === true && { speakersPay: true }),
    ...(typeof f.session === 'string' && f.session.trim() && { session: f.session.trim() }),
    ...(Number.isFinite(Number.parseFloat(String(f.guestFreeUpToAge ?? ''))) && { guestFreeUpToAge: Number.parseFloat(String(f.guestFreeUpToAge)) }),
  }));
}
