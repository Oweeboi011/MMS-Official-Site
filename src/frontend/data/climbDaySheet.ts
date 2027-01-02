// #96 / #153 climb-day sheet (old app ClimbDaySheet): who's coming, emergency contacts, health, waiver/docs, balance.
// Confidential: health + emergency details; printed for the jump-off, then destroyed (RA 10173).
import type { AdminReg } from './adminRegistrations';
import { isFinisherCertificate } from './climbers';
import { memberBalance } from './myClimbs';
import { getGuests } from './guests';

type Doc = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export interface SheetRow { id: string; name: string; status: 'pending' | 'confirmed'; guests: string[]; type: string; mobile: string; emergency: string; medical: string; waiver: string; docs: number; balance: number; tba: boolean; pledge: string; pickup: string; certificates: string[] }

export function sheetRows(regs: AdminReg[]): SheetRow[] {
  return regs
    .filter((r): r is AdminReg & { status: SheetRow['status'] } => r.status === 'confirmed' || r.status === 'pending')
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => {
      const ec = (r.raw.emergencyContact ?? {}) as Doc;
      const emergency = [str(ec.name), str(ec.relationship) && `(${str(ec.relationship)})`, str(ec.mobile)].filter(Boolean).join(' ');
      const pledge = r.pledge ? [r.pledge.cashPledge && `₱${r.pledge.cashPledge}${r.pledge.payWithFees ? ' with fees' : ' cash on the day'}`, r.pledge.inKind].filter(Boolean).join(' · ') : '';
      return {
        id: r.id, name: r.name || '(no name)', status: r.status,
        guests: getGuests(r.raw).map((g, i) => str(g?.name) || `Guest ${i + 1} (name missing)`),
        type: r.memberType, mobile: r.mobile, emergency, medical: str(r.raw.medicalConditions),
        waiver: r.waiver ? `signed: ${r.waiver.name}` : 'NOT signed', docs: r.uploaded.length, balance: memberBalance(r), tba: r.tba, pledge, pickup: r.pickup,
        certificates: [...r.fees, ...r.selfPaid, ...r.sponsored].map((f) => f.label).filter(isFinisherCertificate),
      };
    });
}

export function sheetTotals(rows: SheetRow[]) {
  const people = rows.reduce((count, r) => count + 1 + r.guests.length, 0);
  const confirmed = rows.reduce((count, r) => count + (r.status === 'confirmed' ? 1 + r.guests.length : 0), 0);
  return {
    people,
    confirmed,
    pending: people - confirmed,
    withMedical: rows.filter((r) => r.medical).length,
    unsignedWaivers: rows.filter((r) => r.waiver === 'NOT signed').length,
    certificates: rows.reduce((count, r) => count + r.certificates.length, 0),
    owing: rows.filter((r) => r.balance > 0).length,
  };
}

// Van planning: rows grouped by assigned pickup point (in the climb's order), unassigned last.
export function byPickup(rows: SheetRow[], points: string[]): { pickup: string; rows: SheetRow[] }[] {
  const order = [...points, ...new Set(rows.map((r) => r.pickup).filter((p) => p && !points.includes(p)))];
  const groups = order.map((pickup) => ({ pickup, rows: rows.filter((r) => r.pickup === pickup) }));
  return [...groups, { pickup: '', rows: rows.filter((r) => !r.pickup) }].filter((g) => g.rows.length > 0);
}
