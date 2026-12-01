// Going / Interested on calendar activities (eventRsvps, ADR 0013). One doc per person per activity: `${eventId}__${uid}`.
import type { CalendarEvent } from '../lib/monthGrid';

export type RsvpStatus = 'going' | 'interested';
export interface Rsvp { eventId: string; uid: string; status: RsvpStatus }
export interface RsvpTally { going: number; interested: number; mine: RsvpStatus | null }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'event';

// Stable while the date and title stay the same; the rules check this exact shape.
export const eventId = (e: Pick<CalendarEvent, 'start' | 'title'>) => `${e.start}-${slug(e.title)}`;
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
