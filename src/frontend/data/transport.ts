// Officers' transport plan for one climb or training: who rides which van, who drives, who hasn't answered.
import { isActiveRegistration, type AdminReg } from './adminRegistrations';
import type { Van } from './climbPrivate';
import type { Ride } from './travel';

interface VanLoad { van: Van; riders: AdminReg[]; people: number; over: number }
export interface TransportPlan { rows: AdminReg[]; people: Record<Ride | '', number>; seatsOffered: number; vans: VanLoad[]; unassigned: number }

const people = (regs: AdminReg[]) => regs.reduce((n, r) => n + r.headcount, 0); // family members ride too

export function transportPlan(regs: AdminReg[], vans: Van[]): TransportPlan {
  const rows = regs.filter(isActiveRegistration);
  const by = (ride: Ride | '') => rows.filter((r) => r.travel.ride === ride);
  const riders = by('van');
  const loads = vans.map((van) => {
    const mine = riders.filter((r) => r.vanId === van.id);
    const load = people(mine);
    return { van, riders: mine, people: load, over: van.seats ? Math.max(0, load - van.seats) : 0 };
  });
  return {
    rows, vans: loads, people: { van: people(riders), own: people(by('own')), unsure: people(by('unsure')), '': people(by('')) },
    seatsOffered: rows.reduce((n, r) => n + r.travel.seats, 0),
    unassigned: people(riders) - loads.reduce((n, l) => n + l.people, 0),
  };
}
