// Which events this device sent to Google Calendar, so the button can say "Added". A hint only: the site cannot
// see the person's calendar, so an event deleted there still shows as added here.
const KEY = 'mms.calendarAdded';

function read(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const isCalendarAdded = (uid: string): boolean => read().includes(uid);

export function markCalendarAdded(uid: string): void {
  const all = read();
  if (all.includes(uid)) return;
  try { localStorage.setItem(KEY, JSON.stringify([...all, uid].slice(-200))); } catch { /* storage blocked: no marker */ }
}
