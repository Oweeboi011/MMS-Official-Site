// Own module: the calendar pop-up links pages without pulling in the training schedule code.
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId } from './eventRsvp';

// Every calendar event but a climb has its own page: published ones by entry id, planned samples by event id.
export const eventKey = (e: CalendarEvent) => e.entryId ?? eventId(e);
export const eventPath = (e: CalendarEvent) => (e.climbId ? `/climbs/${e.climbId}` : `/events/${eventKey(e)}`);
