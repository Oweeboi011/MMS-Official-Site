// Pure date helpers for the activity calendar. Days are 'YYYY-MM-DD' strings so no time zone can shift them.
export interface CalendarEvent { start: string; end?: string; title: string; kind: string; detail?: string; details?: string; url?: string; poster?: string; entryId?: string; rosterId?: string; removed?: boolean; postponed?: boolean; climbId?: string; course?: string; trainingRecordId?: string; bmcProper?: boolean; activities?: string; expectations?: string; needs?: string; agenda?: string; speakers?: string; required?: boolean; hike?: boolean; officers?: string; itinerary?: string; fees?: string; team?: string; photos?: string } // agenda, speakers, officers, itinerary, fees, team, photos: rows as JSON
export interface Month { year: number; month: number } // month: 0-11

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const toDay = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

export const monthOf = (day: string): Month => ({ year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) - 1 });
export const shiftMonth = ({ year, month }: Month, by: number): Month => {
  const d = new Date(Date.UTC(year, month + by, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
};

// Weeks (Sunday first) that cover the month, including the neighbouring days that fill the first and last week.
export function monthGrid({ year, month }: Month): string[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const start = first.getTime() - first.getUTCDay() * DAY_MS;
  const last = new Date(Date.UTC(year, month + 1, 0));
  const weeks = Math.ceil((first.getUTCDay() + last.getUTCDate()) / 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => toDay(new Date(start + (w * 7 + d) * DAY_MS))));
}

const endOf = (e: CalendarEvent) => (e.end && e.end > e.start ? e.end : e.start);
export const eventsOnDay = (events: CalendarEvent[], day: string) => events.filter((e) => e.start <= day && day <= endOf(e));
export const isPast = (e: CalendarEvent, today: string) => endOf(e) < today;
export const eventKey = (e: CalendarEvent) => `${e.start}-${e.title}`;
export const sortEvents = (events: CalendarEvent[]) => [...events].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));

// Opens on the month of the next activity still to come (an ongoing one counts as today), else the latest month.
export function initialMonth(events: CalendarEvent[], today: string): Month {
  const sorted = sortEvents(events);
  if (!sorted.length) return monthOf(today);
  const next = sorted.find((e) => endOf(e) >= today);
  if (!next) return monthOf(sorted[sorted.length - 1].start);
  return monthOf(next.start > today ? next.start : today);
}

export const firstEventDay = (events: CalendarEvent[], { year, month }: Month): string | null =>
  sortEvents(events).find((e) => { const m = monthOf(e.start); return m.year === year && m.month === month; })?.start ?? null;
