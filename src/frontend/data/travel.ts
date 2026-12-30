// How each person gets to a climb or training. The MMS van is its transport fee, so taking it and owing it can't differ.
import type { Doc } from '../lib/firestoreRest';
import { optionalFees } from './feeEngine';
import { pesoLabel } from './feeModel';
import { feeLines, type FeeItem, type MemberType } from './registration';

export type Ride = 'van' | 'own' | 'unsure';
export interface Travel { ride: Ride | ''; fee: string; seats: number } // fee: the transport line taken; seats: offered in their own car
export const NO_TRAVEL: Travel = { ride: '', fee: '', seats: 0 };
export const MAX_SEATS = 8;
export const RIDE_LABEL: Record<Ride | '', string> = { van: 'MMS van', own: 'Own transport', unsure: 'Not sure yet', '': 'No answer yet' };

export const isTransportFee = (label: string) => /transp/i.test(label);
const transportFees = (fees: FeeItem[]) => optionalFees(fees).filter((f) => isTransportFee(f.label));
const linesOf = (raw: Doc) => (Array.isArray(raw.feeBreakdown) ? raw.feeBreakdown : []).map((l) => (l ?? {}) as { label?: string; optional?: boolean; selected?: boolean });

// A ticked transport fee always means the van; one left unticked, or sold since they answered, is not an answer.
export function travelOf(raw: Doc, fees: FeeItem[] = []): Travel {
  const lines = linesOf(raw).filter((l) => isTransportFee(String(l.label ?? '')));
  const taken = lines.find((l) => l.selected === true);
  if (taken) return { ride: 'van', fee: String(taken.label), seats: 0 };
  if (raw.travel === 'own') return { ride: 'own', fee: '', seats: Math.min(MAX_SEATS, Math.max(0, Math.trunc(Number(raw.seatsOffered)) || 0)) };
  const free = !transportFees(fees).length && (!lines.length || fees.length > 0);
  if (raw.travel === 'unsure' || (raw.travel === 'van' && free)) return { ...NO_TRAVEL, ride: raw.travel };
  return NO_TRAVEL;
}

// Asked on trainings, and on climbs that sell a seat. A transport fee everyone pays leaves nothing to ask.
export const asksTravel = (training: boolean, fees: FeeItem[]) =>
  transportFees(fees).length > 0 || (training && !fees.some((f) => isTransportFee(f.label)));

export interface TravelOption { value: string; label: string; travel: Travel }
export const travelValue = (t: Travel) => (t.ride === 'van' ? `van:${t.fee}` : t.ride);
export function travelOptions(fees: FeeItem[]): TravelOption[] {
  const sold = transportFees(fees);
  const vans = sold.length
    ? sold.map((f) => ({ label: `MMS van · ${f.label} (${pesoLabel(f.amount)})`, fee: f.label }))
    : [{ label: RIDE_LABEL.van, fee: '' }];
  return [...vans.map((v) => ({ label: v.label, travel: { ride: 'van' as const, fee: v.fee, seats: 0 } })),
    ...(['own', 'unsure'] as const).map((ride) => ({ label: RIDE_LABEL[ride], travel: { ...NO_TRAVEL, ride } }))]
    .map((o) => ({ ...o, value: travelValue(o.travel) }));
}

// Optional fees ticked, with the transport ones set to match the answer.
export function travelExtras(extras: Record<string, boolean>, travel: Travel): Record<string, boolean> {
  const rest = Object.fromEntries(Object.entries(extras).filter(([label]) => !isTransportFee(label)));
  return travel.ride === 'van' && travel.fee ? { ...rest, [travel.fee]: true } : rest;
}

export const travelFields = (t: Travel) => ({ travel: t.ride, seatsOffered: t.ride === 'own' ? t.seats : 0 });

// What to save on a registration: the answer, and its fee lines when the climb sells a seat.
export function travelPatch(raw: Doc, fees: FeeItem[], travel: Travel): Doc {
  if (!transportFees(fees).length) { // no seat sold (any more): a line ticked before must not outvote the new answer
    const old = linesOf(raw);
    const stale = old.some((l) => l.selected && isTransportFee(String(l.label ?? '')));
    return { ...travelFields(travel), ...(stale && { feeBreakdown: old.map((l) => (isTransportFee(String(l.label ?? '')) ? { ...l, selected: false } : l)) }) };
  }
  const ticked = Object.fromEntries(linesOf(raw).filter((l) => l.optional && l.selected).map((l) => [String(l.label), true]));
  const who: MemberType = raw.memberType === 'member' ? 'member' : 'joiner';
  return { ...travelFields(travel), feeBreakdown: feeLines(fees, who, travelExtras(ticked, travel)) };
}
