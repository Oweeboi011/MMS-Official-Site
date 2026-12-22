import type { Doc } from '../lib/firestoreRest';
import { flatCodec, rowsFromForm, rowsToForm, type Column, type RecordRow } from './records';

// The MMS Post Climb Report template's fields beyond the summary (limits mirror functions/shared/closeoutDetails.js).
export const DETAIL_TEXT = [
  { key: 'classification', label: 'Classification', max: 60, group: 'header', hint: 'E.g. Training Climb' },
  { key: 'category', label: 'Category', max: 60, group: 'header', hint: 'E.g. External' },
  { key: 'trailName', label: 'Trail name / description', max: 200, group: 'trail' },
  { key: 'trailClass', label: 'Trail class', max: 40, group: 'trail', hint: 'E.g. Class 4' },
  { key: 'kmUp', label: 'Km up', max: 20, group: 'trail' },
  { key: 'hrsUp', label: 'Hours up', max: 20, group: 'trail' },
  { key: 'kmDown', label: 'Km down', max: 20, group: 'trail' },
  { key: 'hrsDown', label: 'Hours down', max: 20, group: 'trail' },
  { key: 'days', label: 'Days', max: 20, group: 'trail' },
  { key: 'nights', label: 'Nights', max: 20, group: 'trail' },
  { key: 'elevation', label: 'Highest point (MASL)', max: 20, group: 'trail' },
  { key: 'positivePoints', label: 'Positive points', max: 2000, group: 'feedback' },
  { key: 'negativePoints', label: 'Negative points', max: 2000, group: 'feedback' },
  { key: 'stravaLink', label: 'Strava / Garmin link (https)', max: 300, group: 'photos' },
  { key: 'photosLink', label: 'Photo album link (https)', max: 300, group: 'photos' },
] as const;
export type DetailKey = typeof DETAIL_TEXT[number]['key'];
export type DetailGroup = typeof DETAIL_TEXT[number]['group'];

// Roles as the template lists them; the officer fills in names.
const TEMPLATE_ROLES = ['Team Leader', 'Assistant Team Leader', 'Medic', 'Scribe', 'Lead Person', 'Mid Person', 'Sweep Person', 'Other Climb Officer'] as const;
export const officialColumns: Column[] = [
  { key: 'role', label: 'Role', required: true, max: 60, suggestions: TEMPLATE_ROLES },
  { key: 'name', label: 'Name', max: 120 },
];
export const timedItineraryColumns: Column[] = [
  { key: 'day', label: 'Day', required: true, max: 120 },
  { key: 'time', label: 'Time', max: 20 },
  { key: 'activity', label: 'Activity', required: true, max: 200 },
  { key: 'masl', label: 'MASL', max: 20 },
];
export const peopleColumns: Column[] = [
  { key: 'name', label: 'Name', required: true, max: 120 },
  { key: 'type', label: 'Member, guest, trainee or make-up', max: 30, suggestions: ['Member', 'Guest', 'Trainee', 'Make-up'] },
  { key: 'positive', label: 'Positive feedback', max: 1000 },
  { key: 'negative', label: 'Negative feedback', max: 1000 },
];
const TABLES = { officials: officialColumns, itinerary: timedItineraryColumns, people: peopleColumns } as const;
type TableKey = keyof typeof TABLES;

export type CloseoutDetails = Record<DetailKey, string> & Record<TableKey, Record<string, string>[]> & { preClimb: string[] };
// The form keeps the tables as JSON text (RecordsInput).
export type DetailsDraft = Record<DetailKey, string> & Record<TableKey, string> & { preClimb: string[] };

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const textOf = (raw: Doc) => Object.fromEntries(DETAIL_TEXT.map(({ key }) => [key, str(raw[key])])) as Record<DetailKey, string>;

export function toDetails(value: unknown): CloseoutDetails {
  const raw = (value && typeof value === 'object' ? value : {}) as Doc;
  const table = (key: TableKey) => flatCodec(TABLES[key]).decode(raw[key]).map((r) => Object.fromEntries(TABLES[key].map((c) => [c.key, String(r[c.key] ?? '')])));
  return {
    ...textOf(raw),
    officials: table('officials'), itinerary: table('itinerary'), people: table('people'),
    preClimb: (Array.isArray(raw.preClimb) ? raw.preClimb : []).filter((k): k is string => typeof k === 'string'),
  };
}

const starterOfficials = TEMPLATE_ROLES.slice(0, 7).map((role) => ({ role, name: '' }));

// Takes anything (older reports have no details) and normalises it first.
export function detailsDraft(saved: unknown): DetailsDraft {
  const d = toDetails(saved);
  const form = (rows: Record<string, string>[]) => rowsToForm(rows as RecordRow[]);
  return { ...textOf(d as unknown as Doc), officials: form(d.officials.length ? d.officials : starterOfficials), itinerary: form(d.itinerary), people: form(d.people), preClimb: d.preClimb };
}

export const EMPTY_DETAILS: DetailsDraft = detailsDraft(toDetails({}));

// What the save callable takes: tables back to arrays, officials without a name dropped.
export function detailsInput(d: DetailsDraft) {
  const rows = (key: TableKey) => flatCodec(TABLES[key]).encode(rowsFromForm(d[key])) as Record<string, string>[];
  return { ...textOf(d as unknown as Doc), officials: rows('officials').filter((r) => r.name), itinerary: rows('itinerary'), people: rows('people'), preClimb: d.preClimb };
}

export const isHttpsLink = (v: string) => !v || /^https:\/\/\S+$/.test(v);

// The timed itinerary table as plain text, for reports whose free-text itinerary box was left empty.
export function itineraryText(d: DetailsDraft): string {
  const lines: string[] = [];
  let day = '';
  for (const r of detailsInput(d).itinerary) {
    if (r.day !== day) { day = r.day; lines.push(`${lines.length ? '\n' : ''}${day}`); }
    lines.push([r.time, r.activity, r.masl && `(${r.masl} MASL)`].filter(Boolean).join(' '));
  }
  return lines.join('\n').slice(0, 5000);
}

interface ReportParts { narrative: string; actualDates: string; actualLocation: string; actualItinerary: string; attendanceConfirmed: boolean; handoverDate: string; recipient: string; details: DetailsDraft }

// #793 R4: what Submit needs, as named parts, so the form can say what is still missing.
export function reportProgress(v: ReportParts, needsHandover: boolean): { label: string; done: boolean }[] {
  return [
    { label: 'What happened', done: Boolean(v.narrative.trim()) },
    { label: 'Actual dates and place', done: Boolean(v.actualDates.trim() && v.actualLocation.trim()) },
    { label: 'Itinerary', done: Boolean(v.actualItinerary.trim() || itineraryText(v.details)) },
    { label: 'Attendance confirmed', done: v.attendanceConfirmed },
    ...(needsHandover ? [{ label: 'Handover', done: Boolean(v.handoverDate && v.recipient.trim()) }] : []),
  ];
}
