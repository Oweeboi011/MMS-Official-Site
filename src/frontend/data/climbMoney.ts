// Old-app climb cards: per-fee collection and a money check of one climb's registrations (amounts in pesos, summed in cents).
import { derivePaymentStatus, isActiveRegistration, receiptTotal, refundedTotal, type AdminReg } from './adminRegistrations';

const cents = (n: number) => Math.round(n * 100);
const lineCents = (amount: string) => {
  const n = Number.parseFloat(amount.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? cents(n) : 0;
};
const netCents = (reg: AdminReg) => cents(receiptTotal(reg, 'verified')) - cents(refundedTotal(reg));

export interface FeeCollection { label: string; expected: number; collected: number }

// Verified money less refunds splits across a person's fee lines by price, as the closeout statement does.
export function feeCollection(regs: AdminReg[]): FeeCollection[] {
  const lines = new Map<string, { expected: number; collected: number }>();
  for (const reg of regs) {
    const items = reg.fees.map((l) => ({ label: l.label || 'Fee', amount: lineCents(l.amount) }));
    const expected = items.reduce((t, i) => t + i.amount, 0);
    const net = Math.min(Math.max(netCents(reg), 0), expected);
    if (!isActiveRegistration(reg) && !net) continue;
    for (const item of items) {
      const line = lines.get(item.label) ?? { expected: 0, collected: 0 };
      line.expected += item.amount;
      line.collected += expected ? Math.round(net * item.amount / expected) : 0;
      lines.set(item.label, line);
    }
  }
  return [...lines].map(([label, l]) => ({ label, expected: l.expected / 100, collected: l.collected / 100 }));
}

export interface MoneyCheck {
  verified: number; awaiting: number; rejected: number; refunds: number;
  overpaid: { reg: AdminReg; credit: number }[];
  mismatched: { reg: AdminReg; stored: string; actual: string }[];
}

const sum = (regs: AdminReg[], f: (r: AdminReg) => number) => regs.reduce((t, r) => t + cents(f(r)), 0) / 100;

// Overpaid: verified net above what is owed (TBA totals skipped). Mismatched: stored payment status disagrees with its payments.
export function moneyCheck(regs: AdminReg[]): MoneyCheck {
  const overpaid = regs
    .filter((r) => !r.tba && netCents(r) > cents(r.total))
    .map((reg) => ({ reg, credit: (netCents(reg) - cents(reg.total)) / 100 }));
  const mismatched = regs
    .filter((r) => r.payments.length > 0)
    .map((reg) => ({ reg, stored: reg.paymentStatus, actual: derivePaymentStatus(reg.payments) }))
    .filter((m) => m.stored !== m.actual);
  return {
    verified: sum(regs, (r) => receiptTotal(r, 'verified')), awaiting: sum(regs, (r) => receiptTotal(r, 'submitted')),
    rejected: sum(regs, (r) => receiptTotal(r, 'rejected')), refunds: sum(regs, refundedTotal), overpaid, mismatched,
  };
}
