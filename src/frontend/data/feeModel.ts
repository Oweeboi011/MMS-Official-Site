import type { FeeItem } from './registration';

// A climb's fees mix three kinds of line (old app feeSummary): required (everyone), optional (only if availed) and the
// guest fee (joiners only). The headline total is the required fees only; TBA lines are flagged, never counted as 0.
const amountOf = (text: string): number | null => {
  const n = parseFloat(text.replace(/[^0-9.]/g, ''));
  return Number.isNaN(n) ? null : n;
};

export const pesoLabel = (text: string): string => {
  const n = amountOf(text);
  return n === null ? text || 'TBA' : `₱${n.toLocaleString('en-PH')}`;
};

// Who a Training fee line can be sponsored for (ADR 0027): field, and how to name them.
const SPONSOR_FOR = [['sponsorTrainees', 'trainees'], ['sponsorSpeakers', 'speakers'], ['sponsorTcom', 'TCom'], ['sponsorExecom', 'ExeCom']] as const;
export const sponsorFields = SPONSOR_FOR.map(([field]) => field);

export function sponsorNote(f: FeeItem): string {
  const who = SPONSOR_FOR.filter(([field]) => f[field]).map(([, name]) => name).join(', ');
  const by = f.sponsoredBy ? ` by ${f.sponsoredBy}` : '';
  return who && `Sponsored for ${who}${by}`;
}

const sumOf = (items: FeeItem[]) => items.reduce((sum, f) => sum + (amountOf(f.amount) ?? 0), 0);

export function feeModel(items: FeeItem[]) {
  const guest = items.find((f) => f.isGuestFee) ?? null;
  const required = items.filter((f) => !f.isGuestFee && !f.optional);
  const optional = items.filter((f) => !f.isGuestFee && f.optional);
  const amounts = required.map((f) => amountOf(f.amount));
  return {
    required, optional, guest,
    // Training: trainees skip lines sponsored for them; members joining skip trainees-only lines.
    total: sumOf(required.filter((f) => !f.sponsorTrainees)),
    memberTotal: sumOf(required.filter((f) => !f.traineesOnly)),
    joiningDiffers: required.some((f) => f.traineesOnly || f.sponsorTrainees),
    hasTba: amounts.some((n) => n === null),
    hasAmount: amounts.some((n) => n !== null),
  };
}

// A batch's fee lines tagged with one calendar session (ADR 0020), matched by title ignoring case and spacing.
export const sessionKey = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
export const sessionFees = (items: FeeItem[], session: string): FeeItem[] => items.filter((f) => f.session && sessionKey(f.session) === sessionKey(session));

const sponsorOf = (f: Record<string, unknown>): Partial<FeeItem> => ({
  ...Object.fromEntries(sponsorFields.filter((k) => f[k] === true).map((k) => [k, true])),
  ...(typeof f.sponsoredBy === 'string' && f.sponsoredBy.trim() && { sponsoredBy: f.sponsoredBy.trim() }),
});

// A climb document's `fees` array as fee items (label required; a blank amount is TBA).
export function feeItemsFromDoc(fees: unknown): FeeItem[] {
  return (Array.isArray(fees) ? fees : []).map((f) => (f ?? {}) as Record<string, unknown>).filter((f) => typeof f.label === 'string' && f.label).map((f) => ({
    label: String(f.label), amount: String(f.amount ?? '').trim() || 'TBA', note: typeof f.note === 'string' ? f.note : '', optional: f.optional === true, isGuestFee: f.isGuestFee === true,
    ...(f.shareable === true && { shareable: true }),
    ...(f.requiresMedCert === true && { requiresMedCert: true }),
    ...(f.traineesOnly === true && { traineesOnly: true }),
    ...(f.speakersPay === true && { speakersPay: true }),
    ...sponsorOf(f),
    ...(typeof f.session === 'string' && f.session.trim() && { session: f.session.trim() }),
    ...(Number.isFinite(Number.parseFloat(String(f.guestFreeUpToAge ?? ''))) && { guestFreeUpToAge: Number.parseFloat(String(f.guestFreeUpToAge)) }),
  }));
}
