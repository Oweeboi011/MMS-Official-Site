// Training pages list their course's sessions from the Calendar of Activities, so a date is entered once.
import type { CalendarEvent } from '../lib/monthGrid';
import { dateLabel } from './entryBlocks';
import type { ContentBlock } from './subpages';

// today: Manila 'YYYY-MM-DD'. A session stays listed through its last day.
export function upcomingSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  return events.filter((e) => e.course === course && !e.removed && (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start));
}

const when = (e: CalendarEvent) => `${dateLabel(e.start, e.end)}, ${e.start.slice(0, 4)}`;
export const sessionWhen = (e: CalendarEvent) => [when(e), e.detail].filter(Boolean).join(' · ');

// A published session's own page (course details); samples have no entry, so no page.
export const sessionPath = (e: CalendarEvent) => (e.entryId ? `/training/sessions/${e.entryId}` : '');

export function sessionsBlocks(sessions: CalendarEvent[]): ContentBlock[] {
  const head = { eyebrow: 'Schedule', title: 'Upcoming sessions.' };
  if (!sessions.length) return [{ ...head, type: 'text', paragraphs: ['No sessions on the Calendar of Activities yet. Send us a message to ask about the next one.'] }];
  return [{
    ...head, type: 'table', intro: 'From the Calendar of Activities.', columns: ['Date', 'Session', 'Venue', 'Details'],
    rows: sessions.map((e) => [when(e), e.title, e.detail ?? '', e.details ?? '']),
  }];
}
