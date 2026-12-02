// Bulk actions on selected registrations (#443): what each would change, so the confirm dialog can list it first.
import type { AdminReg } from './adminRegistrations';

export const BULK_ACTIONS = [['confirmed', 'Confirm'], ['waitlisted', 'Waitlist'], ['cancelled', 'Cancel'], ['paid', 'Verify submitted payments']] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number][0];

export interface BulkStep { reg: AdminReg; change: string; payments: number[] }

const submitted = (reg: AdminReg) => reg.payments.flatMap((p, i) => (p.status === 'submitted' ? [i] : []));

// No-ops (already that status, nothing submitted) are skipped and listed apart, never written.
export function bulkPlan(regs: AdminReg[], action: BulkAction): { steps: BulkStep[]; skipped: AdminReg[] } {
  const steps: BulkStep[] = [];
  const skipped: AdminReg[] = [];
  for (const reg of regs) {
    if (action === 'paid') {
      const payments = submitted(reg);
      if (payments.length) steps.push({ reg, payments, change: `verify ${payments.length} payment${payments.length > 1 ? 's' : ''}` });
      else skipped.push(reg);
    } else if (reg.status === action) {
      skipped.push(reg);
    } else {
      steps.push({ reg, payments: [], change: `${reg.status} → ${action}` });
    }
  }
  return { steps, skipped };
}
