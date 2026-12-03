// Training pages list their course's sessions from the Calendar of Activities, so a date is entered once.
import type { CalendarEvent } from '../lib/monthGrid';
import { dateLabel } from './entryBlocks';
import type { ContentBlock } from './subpages';

// today: Manila 'YYYY-MM-DD'. A session stays listed through its last day.
export function upcomingSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  return events.filter((e) => e.course === course && !e.removed && (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start));
}

const when = (e: CalendarEvent) => `${dateLabel(e.start, e.end)}, ${e.start.slice(0, 4)}`;

// One block per session that says what trainees will do there and what is expected of them.
function sessionDetail(e: CalendarEvent): ContentBlock[] {
  if (!e.activities && !e.expectations) return [];
  const paragraphs = [e.activities && `What trainees will do: ${e.activities}`, e.expectations && `What is expected: ${e.expectations}`].filter((p): p is string => !!p);
  return [{ type: 'text', eyebrow: [when(e), e.detail].filter(Boolean).join(' · '), title: `${e.title}.`, paragraphs }];
}

export function sessionsBlocks(sessions: CalendarEvent[]): ContentBlock[] {
  const head = { eyebrow: 'Schedule', title: 'Upcoming sessions.' };
  if (!sessions.length) return [{ ...head, type: 'text', paragraphs: ['No sessions on the Calendar of Activities yet. Send us a message to ask about the next one.'] }];
  return [{
    ...head, type: 'table', intro: 'From the Calendar of Activities.', columns: ['Date', 'Session', 'Venue', 'Details'],
    rows: sessions.map((e) => [when(e), e.title, e.detail ?? '', e.details ?? '']),
  }, ...sessions.flatMap(sessionDetail)];
}
