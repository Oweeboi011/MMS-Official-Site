// Training pages list their course's sessions from the Calendar of Activities, so a date is entered once.
import type { CalendarEvent } from '../lib/monthGrid';
import { eventId } from './eventRsvp';
import { dateLabel } from './entryBlocks';
import type { ContentBlock } from './subpages';

const live = (e: CalendarEvent, course: string) => e.course === course && !e.removed;
const byDate = (a: CalendarEvent, b: CalendarEvent) => a.start.localeCompare(b.start);

// today: Manila 'YYYY-MM-DD'. A session stays listed through its last day.
export function upcomingSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  return events.filter((e) => live(e, course) && (e.end || e.start) >= today).sort(byDate);
}

// The season = the calendar year of the next session (else this year), past sessions of it included.
export function seasonSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  const year = (upcomingSessions(events, course, today)[0]?.start ?? today).slice(0, 4);
  return events.filter((e) => live(e, course) && e.start.startsWith(year)).sort(byDate);
}

const when = (e: CalendarEvent) => `${dateLabel(e.start, e.end)}, ${e.start.slice(0, 4)}`;
export const eventWhen = (e: CalendarEvent) => [when(e), e.detail].filter(Boolean).join(' · ');

// Every calendar event but a climb has its own page: published ones by entry id, planned samples by event id.
export const eventKey = (e: CalendarEvent) => e.entryId ?? eventId(e);
export const eventPath = (e: CalendarEvent) => (e.climbId ? `/climbs/${e.climbId}` : `/events/${eventKey(e)}`);

export function sessionsBlocks(sessions: CalendarEvent[]): ContentBlock[] {
  const head = { eyebrow: 'Schedule', title: 'Upcoming sessions.' };
  if (!sessions.length) return [{ ...head, type: 'text', paragraphs: ['No sessions on the Calendar of Activities yet. Send us a message to ask about the next one.'] }];
  return [{
    ...head, type: 'table', intro: 'From the Calendar of Activities. Click a session for its page.', columns: ['Date', 'Session', 'Venue', 'Details'],
    rows: sessions.map((e) => [when(e), e.title, e.detail ?? '', e.details ?? '']), links: sessions.map(eventPath),
  }];
}

export function seasonBlock(sessions: CalendarEvent[]): ContentBlock[] {
  if (!sessions.length) return [];
  return [{
    type: 'table', eyebrow: 'Season calendar', title: 'A BMC season, week by week.', intro: 'From the Calendar of Activities. Click an activity for its page.',
    columns: ['Date', 'Activity', 'Venue'], rows: sessions.map((e) => [when(e), e.title, e.detail ?? '']), links: sessions.map(eventPath),
  }];
}
