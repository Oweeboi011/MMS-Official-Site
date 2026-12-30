// Notify me on climbs (eventRsvps, ADR 0013/0017); calendar activity ids. One doc per person per activity: `${eventId}__${uid}`.
import type { CalendarEvent } from '../lib/monthGrid';
import { climbEvents, isTraining, type ScheduleClimb } from './climbs';

export type RsvpStatus = 'going' | 'interested';
export interface Rsvp { eventId: string; uid: string; status: RsvpStatus }
export interface RsvpTally { going: number; interested: number; mine: RsvpStatus | null }

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'event';

// BMCM activities and training climbs take MMS members only; the id carries 'm--' so the rules can tell.
type EventLike = Pick<CalendarEvent, 'start' | 'title'> & Partial<Pick<CalendarEvent, 'course' | 'kind' | 'climbId' | 'rosterId'>>;
const MEMBERS = 'm--'; // a slug never holds '--', so no title can fake it
const membersOnly = (e: Partial<Pick<CalendarEvent, 'course' | 'kind' | 'climbId'>>) => e.course === 'bmcm' || (Boolean(e.climbId) && e.kind === 'Training');

// Stable while the date and title stay the same; the rules check this exact shape.
export const eventId = (e: EventLike) => e.rosterId || `${e.start}-${membersOnly(e) ? MEMBERS : ''}${slug(e.title)}`;
export const rsvpDocId = (id: string, uid: string) => `${id}__${uid}`;

export const isRsvpStatus = (v: unknown): v is RsvpStatus => v === 'going' || v === 'interested';

export function tallyOf(rsvps: readonly Rsvp[], id: string, myUid: string | null): RsvpTally {
  const mineRow = rsvps.find((r) => r.eventId === id && r.uid === myUid);
  return {
    going: rsvps.filter((r) => r.eventId === id && r.status === 'going').length,
    interested: rsvps.filter((r) => r.eventId === id && r.status === 'interested').length,
    mine: mineRow?.status ?? null,
  };
}

// Pressing the button you already chose clears it, like Facebook.
export const nextRsvp = (current: RsvpStatus | null, pressed: RsvpStatus): RsvpStatus | null => (current === pressed ? null : pressed);

// A climb's Notify me answer uses its calendar entry's id (the rules check that shape).
export function climbRsvpId(c: ScheduleClimb): string | null {
  const e = climbEvents([c])[0];
  return e ? eventId(e) : null;
}
export const canRegister = (c: ScheduleClimb & { cancelled?: boolean }) => !c.over && !c.cancelled && c.status === 'Open';
// "Notify me when registration opens": guests and members on open climbs (training climbs are members-only).
export const canAskToNotify = (c: ScheduleClimb & { cancelled?: boolean }) => canRegister(c) && !isTraining(c);
