// Where to send money (ADR 0007, ADR 0019): a climb's or item's own GCash, else the MMS QR in Site settings.
import type { Doc } from '../lib/firestoreRest';

export interface PayTo { name: string; number: string; qrUrl: string }

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const https = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v : '');

const orNull = (p: PayTo) => (p.name || p.number || p.qrUrl ? p : null);

// Climb, merch item and siteSettings/site all store gcashName, gcashNumber, gcashQrUrl.
export const payToOf = (d: Doc): PayTo | null => orNull({ name: str(d.gcashName), number: str(d.gcashNumber), qrUrl: https(d.gcashQrUrl) });

// A copy kept on a merch order (`payTo` map).
export const payToCopy = (v: unknown): PayTo | null => {
  const p = (v && typeof v === 'object' ? v : {}) as Doc;
  return orNull({ name: str(p.name), number: str(p.number), qrUrl: https(p.qrUrl) });
};

export const payToOr = (own: PayTo | null, mms: PayTo | null): PayTo | null => own ?? mms;
