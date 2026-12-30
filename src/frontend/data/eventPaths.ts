// Own module: the calendar pop-up links pages without pulling in the training schedule code.
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId, slug } from './eventRsvp';

// Events published from scratch hold 'event--<entry id>' in their event id; their address shows the title instead.
const pageId = (e: CalendarEvent) => eventId(e).replace(/event--(?=[a-z0-9]+$)/, `${slug(e.title)}--`);

// One page per event but a climb. Links by event id, entry id or an earlier title still find it, then forward.
export const isEventPage = (e: CalendarEvent, id: string) =>
  [pageId(e), eventId(e), e.entryId].includes(id) || (Boolean(e.entryId) && id.endsWith(`--${e.entryId?.toLowerCase()}`));
export const eventPath = (e: CalendarEvent) => (e.climbId ? `/climbs/${e.climbId}` : `/events/${pageId(e)}`);
