// What one registration owes, from the climb's *current* fees (old app utils/registrationFees.js, ported as is).
// feeBreakdown only says which optional fees were ticked; the guest fee follows member type; guests add their own
// lines; a shared service (porter) splits across its group; fees an admin marked paid directly are not owed to MMS.
// Without the climb's fees (deleted climb), the stored feeBreakdown snapshot is summed instead.
import { getGuests, guestOwesFee } from './guests';
import { feeItemsFromDoc } from './feeModel';
import type { FeeItem } from './registration';

export type ServiceGroups = Record<string, string[][]>; // fee label → groups of registration ids sharing one unit
type StaffRole = 'officer' | 'speaker';
type Role = StaffRole | 'joining'; // joining: a member on a Training who isn't a trainee; officers set it, never the member
// staff: Training record officers by account uid; they skip trainees-only lines, speakers pay only speakersPay lines.
export interface FeeContext { fees: FeeItem[]; startIso: string; groups: ServiceGroups; training?: boolean; staff?: Record<string, StaffRole> }
export interface OwedItem { label: string; amount: string; optional: boolean; isGuestFee: boolean; shareable: boolean; guestName?: string; unitAmount?: string; groupSize?: number; sponsoredBy?: string } // sponsoredBy: covered, not owed ('' = nobody named)
export interface FeeReg { id: string; userId?: unknown; staffRole?: unknown; committees?: unknown; memberType?: unknown; feeBreakdown?: unknown; guests?: unknown; selfPaidFees?: unknown; status?: unknown }

function parseFeeAmount(amount: unknown): number | null {
  const n = Number.parseFloat(String(amount ?? '').replace(/[^0-9.]/g, ''));
  return Number.isNaN(n) ? null : n;
}

export function sumFeeAmounts(items: { amount: string }[]): { total: number; tba: boolean } {
  let total = 0;
  let tba = false;
  for (const i of items) {
    const n = parseFeeAmount(i.amount);
    if (n === null) tba = true;
    else total += n;
  }
  return { total: Math.round(total * 100) / 100, tba };
}

// Firestore can't hold nested arrays: each group is stored as { ids } on climbPrivate.serviceGroups.
export function groupsFromDoc(stored: unknown): ServiceGroups {
  const out: ServiceGroups = {};
  for (const [label, groups] of Object.entries((stored ?? {}) as Record<string, unknown>)) {
    out[label] = (Array.isArray(groups) ? groups : []).map((g) => (Array.isArray(g) ? g : (g as { ids?: string[] })?.ids ?? []).map(String));
  }
  return out;
}
export const groupsToDoc = (groups: string[][]) => groups.map((ids) => ({ ids }));

const dayOf = (v: unknown) => (v && typeof v === 'object' && 'toDate' in v ? (v as { toDate: () => Date }).toDate().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }) : '');

// A role naming "speaker" marks a speaker; any other listed role is an officer.
export function staffOf(officers: unknown): Record<string, StaffRole> {
  const staff: Record<string, StaffRole> = {};
  for (const o of Array.isArray(officers) ? officers : []) {
    const { uid, role } = (o ?? {}) as { uid?: unknown; role?: unknown };
    if (typeof uid !== 'string' || !uid) continue;
    const r: StaffRole = /speaker/i.test(String(role ?? '')) ? 'speaker' : 'officer';
    if (staff[uid] !== 'officer') staff[uid] = r;
  }
  return staff;
}

// A climb doc (and its climbPrivate doc, for sharing groups) as a fee context.
export const contextOf = (climb: Record<string, unknown>, priv?: Record<string, unknown>): FeeContext =>
  ({ fees: feeItemsFromDoc(climb.fees), startIso: dayOf(climb.startDate), groups: groupsFromDoc(priv?.serviceGroups),
    ...(climb.type === 'training' && { training: true, staff: staffOf(climb.officers) }) });

const breakdown = (reg: FeeReg) => (Array.isArray(reg.feeBreakdown) ? reg.feeBreakdown : []) as { label?: string; amount?: string; optional?: boolean; selected?: boolean }[];
const isAvailing = (reg: FeeReg, label: string) => Boolean(breakdown(reg).find((f) => f.label === label)?.selected);
const selfPaidOf = (reg: FeeReg): string[] => (Array.isArray(reg.selfPaidFees) ? reg.selfPaidFees.map(String) : []);

export const optionalFees = (fees: FeeItem[]) => fees.filter((f) => f.optional && !f.isGuestFee);

const groupOf = (reg: FeeReg, groups: ServiceGroups, label: string) => groups[label]?.find((ids) => ids.includes(reg.id));

// One member's share in centavos, so shares add back to the unit price; leftover centavos go to the first listed.
function splitShare(unit: number, reg: FeeReg, group: string[]): number {
  const cents = Math.round(unit * 100);
  const base = Math.floor(cents / group.length);
  return (base + (group.indexOf(reg.id) < cents - base * group.length ? 1 : 0)) / 100;
}

const asItem = (f: FeeItem): OwedItem => ({ label: f.label, amount: f.amount, optional: f.optional, isGuestFee: f.isGuestFee, shareable: Boolean(f.shareable) });

function staffOwes(f: FeeItem, role: Role | undefined): boolean {
  if (!role || f.optional) return true;
  if (f.traineesOnly) return false;
  return role !== 'speaker' || Boolean(f.speakersPay);
}

const ROLES: Role[] = ['officer', 'speaker', 'joining'];

// On the record's officer list, else the role saved when their session registered them (functions: staffRegistration.js).
function staffRole(reg: FeeReg, ctx: FeeContext): Role | undefined {
  const listed = typeof reg.userId === 'string' ? ctx.staff?.[reg.userId] : undefined;
  if (listed || !ctx.training) return listed;
  return ROLES.find((r) => r === reg.staffRole);
}

// Covered on this Training for the person's part in it, or for a committee saved on the registration (never self-declared).
function isSponsored(f: FeeItem, reg: FeeReg, ctx: FeeContext): boolean {
  if (!ctx.training || f.isGuestFee) return false;
  const role = staffRole(reg, ctx);
  const committees = Array.isArray(reg.committees) ? reg.committees : [];
  return Boolean((!role && f.sponsorTrainees) || (role === 'speaker' && f.sponsorSpeakers)
    || (f.sponsorTcom && committees.includes('tcom')) || (f.sponsorExecom && committees.includes('execom')));
}

function memberItems(reg: FeeReg, ctx: FeeContext): OwedItem[] {
  if (!ctx.fees.length) return breakdown(reg).filter((f) => f.selected).map((f) => ({ label: String(f.label ?? ''), amount: String(f.amount ?? ''), optional: Boolean(f.optional), isGuestFee: false, shareable: false }));
  const role = staffRole(reg, ctx);
  return ctx.fees.filter((f) => {
    if (f.isGuestFee) return reg.memberType === 'joiner' && (!role || role === 'joining');
    return (!f.optional || isAvailing(reg, f.label)) && staffOwes(f, role);
  }).map((f) => ({ ...asItem(f), ...(isSponsored(f, reg, ctx) && { sponsoredBy: f.sponsoredBy ?? '' }) }));
}

function priced(item: OwedItem, reg: FeeReg, groups: ServiceGroups): OwedItem {
  const group = item.shareable ? groupOf(reg, groups, item.label) : undefined;
  const unit = parseFeeAmount(item.amount);
  if (!group || group.length <= 1 || unit === null) return item; // solo, or TBA (can't split yet)
  return { ...item, amount: String(splitShare(unit, reg, group)), unitAmount: item.amount, groupSize: group.length };
}

function guestItems(reg: FeeReg, ctx: FeeContext): OwedItem[] {
  return getGuests(reg).flatMap((g) => ctx.fees.filter((f) => guestOwesFee(g, f, ctx.startIso, isAvailing(reg, f.label))).map((f) => ({ ...asItem(f), guestName: g.name || 'Guest' })));
}

function allItems(reg: FeeReg, ctx: FeeContext): OwedItem[] {
  return [...memberItems(reg, ctx).map((i) => priced(i, reg, ctx.groups)), ...(ctx.fees.length ? guestItems(reg, ctx) : [])];
}

const isCovered = (i: OwedItem) => i.sponsoredBy !== undefined;

// Lines owed to MMS; includeNotOwed keeps the paid-directly and sponsored ones (who takes part, e.g. accommodation lists).
export function feeItems(reg: FeeReg, ctx: FeeContext, includeNotOwed = false): OwedItem[] {
  const items = allItems(reg, ctx);
  return includeNotOwed ? items : items.filter((i) => !isCovered(i) && !selfPaidOf(reg).includes(i.label));
}

export const sponsoredItems = (reg: FeeReg, ctx: FeeContext) => allItems(reg, ctx).filter(isCovered);

export const selfPaidItems = (reg: FeeReg, ctx: FeeContext) => allItems(reg, ctx).filter((i) => !isCovered(i) && selfPaidOf(reg).includes(i.label));
export const expectedFees = (reg: FeeReg, ctx: FeeContext) => sumFeeAmounts(feeItems(reg, ctx));
export const itemLabel = (i: OwedItem) => (i.guestName ? `${i.label} — ${i.guestName}` : i.label);
