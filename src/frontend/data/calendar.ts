import { climbAudience } from './climbs';
import { eventId } from './eventRsvp';
import { manilaDay } from '../lib/manila';

// "Add to calendar": one all-day event, as a .ics (RFC 5545) or a Google Calendar link. Only facts the site shows; no times invented.
interface CalendarClimb { id?: string; title: string; location: string; dates: string; start?: Date; end?: Date; type?: string }

// Days are YYYYMMDD; `end` is the day after the last day (exclusive, as both formats expect).
export interface CalendarEntry { uid: string; title: string; start: string; end: string; location?: string; description?: string; url?: string }

const DAY_MS = 86400000;
const compact = (day: string) => day.replaceAll('-', '');
const escapeText = (s: string) => s.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replaceAll('\n', '\\n');

// Lines over 75 octets continue on the next line after a space.
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 75;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 75) cut -= 1;
    parts.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  return [...parts, rest].join('\r\n');
}

export function climbEntry(climb: CalendarClimb, origin: string): CalendarEntry | null {
  if (!climb.start) return null;
  const last = climb.end ?? climb.start;
  const url = `${origin}/climbs/${climb.id ?? ''}`;
  return {
    uid: `${climb.id ?? compact(manilaDay(climb.start))}@metropolitanms.org`,
    title: climb.title,
    start: compact(manilaDay(climb.start)),
    end: compact(manilaDay(new Date(last.getTime() + DAY_MS))),
    location: climb.location || undefined,
    description: `${climbAudience(climb)}. Details and updates: ${url}`,
    url,
  };
}

export function eventEntry(e: { title: string; start: string; end?: string; detail?: string; details?: string }): CalendarEntry {
  const last = e.end && e.end > e.start ? e.end : e.start;
  const nextDay = new Date(new Date(`${last}T00:00:00Z`).getTime() + DAY_MS).toISOString().slice(0, 10);
  return { uid: `${eventId(e)}@metropolitanms.org`, title: e.title, start: compact(e.start), end: compact(nextDay), location: e.detail || undefined, description: e.details || undefined };
}

export function icsOf(entry: CalendarEntry, stamp: Date): string {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MMS//Calendar//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${entry.uid}`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${entry.start}`,
    `DTEND;VALUE=DATE:${entry.end}`,
    `SUMMARY:${escapeText(entry.title)}`,
    ...(entry.location ? [`LOCATION:${escapeText(entry.location)}`] : []),
    ...(entry.description ? [`DESCRIPTION:${escapeText(entry.description)}`] : []),
    ...(entry.url ? [`URL:${entry.url}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

// Opens Google Calendar's own "new event" form, filled in; the person saves it there.
export function googleCalendarUrl(entry: CalendarEntry): string {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: entry.title, dates: `${entry.start}/${entry.end}` });
  if (entry.description) q.set('details', entry.description);
  if (entry.location) q.set('location', entry.location);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export const calendarFileName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'climb'}.ics`;
