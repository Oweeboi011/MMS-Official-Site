// Bulk actions on selected registrations (#443): what each would change, so the confirm dialog can list it first.
import type { AdminReg } from './adminRegistrations';

export const BULK_ACTIONS = [['confirmed', 'Confirm'], ['waitlisted', 'Waitlist'], ['cancelled', 'Cancel'], ['paid', 'Verify submitted payments']] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number][0];

export interface BulkStep { reg: AdminReg; change: string; payments: number[] }

const submitted = (reg: AdminReg) => reg.payments.flatMap((p, i) => (p.status === 'submitted' ? [i] : []));

// What one registrant's action would change; null = nothing (already that status, nothing submitted).
function stepFor(reg: AdminReg, action: BulkAction): BulkStep | null {
  if (action !== 'paid') return reg.status === action ? null : { reg, payments: [], change: `${reg.status} → ${action}` };
  const payments = ['cancelled', 'rejected'].includes(reg.status) ? [] : submitted(reg); // those need a refund or rejection
  return payments.length ? { reg, payments, change: `verify ${payments.length} payment${payments.length > 1 ? 's' : ''}` } : null;
}

// No-ops are skipped and listed apart, never written.
export function bulkPlan(regs: AdminReg[], action: BulkAction): { steps: BulkStep[]; skipped: AdminReg[] } {
  const steps: BulkStep[] = [];
  const skipped: AdminReg[] = [];
  for (const reg of regs) {
    const step = stepFor(reg, action);
    if (step) steps.push(step); else skipped.push(reg);
  }
  return { steps, skipped };
}
