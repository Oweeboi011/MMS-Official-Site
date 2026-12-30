// Own module: the calendar pop-up links pages without pulling in the training schedule code.
import { slug } from '../lib/climbAddress';
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId } from './eventRsvp';

// Events published from scratch hold 'event--<entry id>' in their event id; their address shows the title instead.
const pageId = (e: CalendarEvent) => eventId(e).replace(/event--(?=[a-z0-9]+$)/, `${slug(e.title)}--`);

// One page per event but a climb. Links by event id, entry id or an earlier title still find it, then forward.
export const isEventPage = (e: CalendarEvent, id: string) =>
  [pageId(e), eventId(e), e.entryId].includes(id) || (Boolean(e.entryId) && id.endsWith(`--${e.entryId?.toLowerCase()}`));
export const eventPath = (e: CalendarEvent) => (e.climbId ? `/climbs/${e.climbId}` : `/events/${pageId(e)}`);

// The one page of a Training record: the event linked to it (BMC Proper, else the earliest).
export function recordEvent(events: CalendarEvent[], recordId: string): CalendarEvent | undefined {
  const linked = events.filter((e) => !e.removed && e.trainingRecordId === recordId).sort((a, b) => a.start.localeCompare(b.start));
  return linked.find((e) => e.bmcProper) ?? linked[0];
}
