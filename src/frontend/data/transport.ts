import type { AdminReg } from './adminRegistrations';

// Organized transport (old app TransportRosterCard): riders are live registrations with a "transport" fee ticked;
// an admin assigns each a pickup point. Everyone else live travels on their own.
const LIVE = ['pending', 'confirmed', 'waitlisted'];

function takesTransport(reg: AdminReg): boolean {
  const lines = Array.isArray(reg.raw.feeBreakdown) ? reg.raw.feeBreakdown : [];
  return lines.some((l) => {
    const o = (l ?? {}) as Record<string, unknown>;
    return o.selected === true && /transp/i.test(String(o.label ?? ''));
  });
}

export interface TransportPlan { riders: AdminReg[]; groups: { name: string; riders: AdminReg[] }[]; unset: AdminReg[]; own: number }

export function transportPlan(regs: AdminReg[], points: string[]): TransportPlan {
  const live = regs.filter((r) => LIVE.includes(r.status));
  const riders = live.filter(takesTransport);
  return {
    riders,
    groups: points.map((name) => ({ name, riders: riders.filter((r) => r.pickup === name) })),
    unset: riders.filter((r) => !points.includes(r.pickup)),
    own: live.length - riders.length,
  };
}
