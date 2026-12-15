// Training pages list their course's sessions from the Calendar of Activities, so a date is entered once.
import type { CalendarEvent } from '../lib/monthGrid';
import { eventPath } from './eventPaths';
import { dateLabel } from './entryBlocks';
import type { ContentBlock } from './subpages';

const live = (e: CalendarEvent, course: string) => e.course === course && !e.removed;
const byDate = (a: CalendarEvent, b: CalendarEvent) => a.start.localeCompare(b.start);

// today: Manila 'YYYY-MM-DD'. A session stays listed through its last day.
export function upcomingSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  return events.filter((e) => live(e, course) && (e.end || e.start) >= today).sort(byDate);
}

// This year's sessions already over, latest first.
export function completedSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  return events.filter((e) => live(e, course) && e.start.startsWith(today.slice(0, 4)) && (e.end || e.start) < today).sort(byDate).reverse();
}

const GAP_DAYS = 120; // a longer break between sessions starts a new season (batch)
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

// The season (batch) holding the next session, else the last one: sessions with no break over GAP_DAYS, plus the
// MMS's own Organization events in between (anniversary, sportsfest...). It can run across a new year.
export function seasonSessions(events: CalendarEvent[], course: string, today: string): CalendarEvent[] {
  const all = events.filter((e) => live(e, course)).sort(byDate);
  const seasons: CalendarEvent[][] = [];
  for (const e of all) {
    const last = seasons.at(-1)?.at(-1);
    if (last && daysBetween(last.end ?? last.start, e.start) <= GAP_DAYS) seasons.at(-1)!.push(e);
    else seasons.push([e]);
  }
  const season = seasons.find((s) => (s.at(-1)!.end ?? s.at(-1)!.start) >= today) ?? seasons.at(-1) ?? [];
  if (!season.length) return [];
  const [from, to] = [season[0].start, season.at(-1)!.end ?? season.at(-1)!.start];
  const own = events.filter((e) => e.kind === 'Organization' && !e.removed && !e.course && e.start >= from && e.start <= to);
  return [...season, ...own].sort(byDate);
}

const when = (e: CalendarEvent) => `${dateLabel(e.start, e.end)}, ${e.start.slice(0, 4)}`;
export const eventWhen = (e: CalendarEvent) => [when(e), e.detail].filter(Boolean).join(' · ');


export function sessionsBlocks(sessions: CalendarEvent[]): ContentBlock[] {
  const head = { eyebrow: 'Schedule', title: 'Upcoming sessions.' };
  if (!sessions.length) return [{ ...head, type: 'text', paragraphs: ['No sessions on the Calendar of Activities yet. Send us a message to ask about the next one.'] }];
  return [{
    ...head, type: 'table', intro: 'From the Calendar of Activities. Click a session for its page.', columns: ['Date', 'Session', 'Venue', 'Details'],
    rows: sessions.map((e) => [when(e), e.title, e.detail ?? '', e.details ?? '']), links: sessions.map(eventPath),
  }];
}

export function completedBlock(sessions: CalendarEvent[]): ContentBlock[] {
  if (!sessions.length) return [];
  return [{
    type: 'table', eyebrow: 'Done', title: `Completed this year (${sessions.length}).`, intro: 'Sessions already held. Click one for its page and who attended.',
    columns: ['Date', 'Session', 'Venue'], rows: sessions.map((e) => [when(e), e.title, e.detail ?? '']), links: sessions.map(eventPath),
  }];
}

export function seasonBlock(sessions: CalendarEvent[], course: string): ContentBlock[] {
  if (!sessions.length) return [];
  return [{
    type: 'table', eyebrow: 'Season calendar', title: `A ${course} season, week by week.`, intro: 'From the Calendar of Activities. Click an activity for its page.',
    columns: ['Date', 'Activity', 'Venue'], rows: sessions.map((e) => [when(e), e.title, e.detail ?? '']), links: sessions.map(eventPath),
  }];
}
