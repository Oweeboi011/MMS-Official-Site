// Manila calendar (UTC+8, no DST): climb days, years and "is it over" are judged on Manila dates.
const OFFSET_MS = 8 * 3600_000;

export const manilaDay = (d: Date): string => new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
export const manilaYear = (d: Date): number => Number(manilaDay(d).slice(0, 4));
export const manilaYearStart = (year: number): Date => new Date(Date.UTC(year, 0, 1) - OFFSET_MS);
// 'YYYY-MM-DD' (old admin date picker) = that Manila day.
export const fromManilaDay = (day: string): Date => new Date(`${day}T00:00:00+08:00`);

const STAMP = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' });
// Record time as Manila date + time; `none` when the record has no time (0).
export const manilaStamp = (ms: number, none = ''): string => (ms ? STAMP.format(ms) : none);
