// Old-app climb cards: per-fee collection and a money check of one climb's registrations (amounts in pesos, summed in cents).
import { derivePaymentStatus, isActiveRegistration, overpaidBy, receiptTotal, refundedTotal, statusMismatch, type AdminReg } from './adminRegistrations';

const cents = (n: number) => Math.round(n * 100);
const lineCents = (amount: string) => {
  const n = Number.parseFloat(amount.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? cents(n) : 0;
};
const netCents = (reg: AdminReg) => cents(receiptTotal(reg, 'verified')) - cents(refundedTotal(reg));

export interface FeeCollection { label: string; expected: number; collected: number }

// One person's fee lines with their share of verified money less refunds, split by price (cents).
function lineShares(reg: AdminReg) {
  const items = reg.fees.map((l) => ({ label: l.label || 'Fee', amount: lineCents(l.amount) }));
  const expected = items.reduce((t, i) => t + i.amount, 0);
  const net = Math.min(Math.max(netCents(reg), 0), expected);
  return { net, items: items.map((i) => ({ ...i, share: expected ? Math.round(net * i.amount / expected) : 0 })) };
}

// Verified money less refunds splits across a person's fee lines by price, as the closeout statement does.
export function feeCollection(regs: AdminReg[]): FeeCollection[] {
  const lines = new Map<string, { expected: number; collected: number }>();
  for (const reg of regs) {
    const { net, items } = lineShares(reg);
    if (!isActiveRegistration(reg) && !net) continue;
    for (const item of items) {
      const line = lines.get(item.label) ?? { expected: 0, collected: 0 };
      line.expected += item.amount;
      line.collected += item.share;
      lines.set(item.label, line);
    }
  }
  return [...lines].map(([label, l]) => ({ label, expected: l.expected / 100, collected: l.collected / 100 }));
}

// Each person's collected share per fee line, in the order of `labels` (the statement grid).
export function participantShares(regs: AdminReg[], labels: string[]): { name: string; amounts: number[] }[] {
  return regs.map((reg) => {
    const { items } = lineShares(reg);
    return { name: reg.name, amounts: labels.map((label) => items.filter((i) => i.label === label).reduce((t, i) => t + i.share, 0) / 100) };
  });
}

export interface MoneyCheck {
  verified: number; awaiting: number; rejected: number; refunds: number;
  overpaid: { reg: AdminReg; credit: number }[];
  mismatched: { reg: AdminReg; stored: string; actual: string }[];
}

const sum = (regs: AdminReg[], f: (r: AdminReg) => number) => regs.reduce((t, r) => t + cents(f(r)), 0) / 100;

export function moneyCheck(regs: AdminReg[]): MoneyCheck {
  const overpaid = regs.filter((r) => overpaidBy(r) > 0).map((reg) => ({ reg, credit: overpaidBy(reg) }));
  const mismatched = regs.filter(statusMismatch).map((reg) => ({ reg, stored: reg.paymentStatus, actual: derivePaymentStatus(reg.payments) }));
  return {
    verified: sum(regs, (r) => receiptTotal(r, 'verified')), awaiting: sum(regs, (r) => receiptTotal(r, 'submitted')),
    rejected: sum(regs, (r) => receiptTotal(r, 'rejected')), refunds: sum(regs, refundedTotal), overpaid, mismatched,
  };
}
