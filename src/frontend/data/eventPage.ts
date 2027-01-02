// An event's own page: its blocks load only with that page (lazy), not with the calendar.
import type { CalendarEvent } from '../lib/monthGrid';
import { allTrailsEmbed } from '../lib/trailEmbeds';
import type { TrailMap } from './climbDetail';
import { needsTable } from './needsTable';
import { OFFICER_ROLES } from './recordColumns';
import { rowsFromForm } from './records';
import type { ContentBlock } from './subpages';

const SOON = 'Posted soon by the organizers.';
// Officer text renders as rich text (RichDoc): **bold**, *italic*, - lists, https links.
const rich = (eyebrow: string, title: string, text?: string): ContentBlock => ({ type: 'rich', eyebrow, title, text: text || SOON });

function trainingBlocks(e: CalendarEvent): ContentBlock[] {
  const needs = needsTable(e.needs);
  return [
    { ...rich('Training', 'What trainees will do.', e.activities), collapse: true },
    { ...rich('Training', 'What is expected of trainees.', e.expectations), collapse: true },
    needs // a table (owner 2026-12-30); text with links or italics shows as typed
      ? { type: 'table', eyebrow: 'Prepare', title: 'What trainees need.', ...needs }
      : rich('Prepare', 'What trainees need.', e.needs),
  ];
}

const cell = (row: Record<string, unknown>, key: string) => String(row[key] ?? '').trim();
// Multi-day agenda or itinerary: each day named once, on its first row.
const dayCells = (rows: Record<string, unknown>[]) => rows.map((r, i) => (i > 0 && cell(rows[i - 1], 'day') === cell(r, 'day') ? '' : cell(r, 'day')));
const multiDay = (rows: Record<string, unknown>[]) => new Set(rows.map((r) => cell(r, 'day'))).size > 1;

// The run of show and who speaks, when the organizers have filled them in (any event).
function programBlocks(e: CalendarEvent): ContentBlock[] {
  const agenda = rowsFromForm(e.agenda).filter((r) => cell(r, 'activity'));
  const speakers = rowsFromForm(e.speakers).filter((r) => cell(r, 'name'));
  const blocks: ContentBlock[] = [];
  if (agenda.length) {
    const days = multiDay(agenda) ? dayCells(agenda) : null;
    const rows = agenda.map((r, i) => [...(days ? [days[i]] : []), cell(r, 'time'), cell(r, 'activity'), cell(r, 'lead')]);
    blocks.push({ type: 'table', eyebrow: 'Agenda', title: 'Event flow.', columns: [...(days ? ['Day'] : []), 'Time', 'Activity', 'Led by'], rows });
  }
  if (speakers.length) {
    const note = (r: Record<string, unknown>) => cell(r, 'org') || (cell(r, 'uid') ? 'MMS member' : undefined);
    blocks.push({ type: 'people', eyebrow: 'Speakers', title: 'Speakers and topics.', items: speakers.map((r) => ({ role: cell(r, 'topic') || 'Speaker', name: cell(r, 'name'), note: note(r), uid: cell(r, 'uid') || undefined })) });
  }
  return blocks;
}

type TeamMember = EventOfficer & { shift: string; note: string };
export const eventTeam = (e: CalendarEvent): TeamMember[] => rowsFromForm(e.team).filter((r) => cell(r, 'name'))
  .map((r) => ({ shift: cell(r, 'shift'), role: cell(r, 'role') || 'Volunteer', name: cell(r, 'name'), uid: cell(r, 'uid'), note: cell(r, 'note') }));

// One set of people cards per shift, in the order entered.
function teamBlocks(e: CalendarEvent): ContentBlock[] {
  const shifts = new Map<string, TeamMember[]>();
  for (const p of eventTeam(e)) shifts.set(p.shift, [...(shifts.get(p.shift) ?? []), p]);
  return [...shifts].map(([shift, people]) => ({
    type: 'people', eyebrow: 'Team and shifts', title: shift || 'The team.',
    items: people.map(({ role, name, uid, note }) => ({ role, name, uid: uid || undefined, note: note || undefined })),
  }));
}

// Officers show in the side panel (like a climb's) and count as participants, but are never stored as trainees. On a hike, climb roles get their own card.
export type EventOfficer = { role: string; name: string; uid: string };
const CLIMB_ROLES = new Set(OFFICER_ROLES.map((r) => r.toLowerCase()));
export function eventOfficers(e: CalendarEvent): { climb: EventOfficer[]; training: EventOfficer[] } {
  const all = rowsFromForm(e.officers).filter((r) => cell(r, 'name')).map((r) => ({ role: cell(r, 'role') || 'Officer', name: cell(r, 'name'), uid: cell(r, 'uid') }));
  const onClimb = (o: EventOfficer) => Boolean(e.hike) && CLIMB_ROLES.has(o.role.toLowerCase());
  return { climb: all.filter(onClimb), training: all.filter((o) => !onClimb(o)) };
}

type Person = { uid: string; name: string };
// Two linked accounts match by account; if either is only a typed name, by name.
export const samePerson = (a: Person, b: Person) =>
  (a.uid && b.uid ? a.uid === b.uid : a.name.trim().toLowerCase() === b.name.trim().toLowerCase());

// Officers and speakers take part too (owner 2026-12-29): one row per person, roles joined.
export function eventStaff(e: CalendarEvent): EventOfficer[] {
  const { climb, training } = eventOfficers(e);
  const speakers = rowsFromForm(e.speakers).filter((r) => cell(r, 'name')).map((r) => ({ role: 'Speaker', name: cell(r, 'name'), uid: cell(r, 'uid') }));
  // Linked rows first, so a typed name joins its account whichever list came first.
  const all = [...climb, ...training, ...speakers].sort((a, b) => Number(!a.uid) - Number(!b.uid));
  const people: EventOfficer[] = [];
  for (const p of all) {
    const at = people.findIndex((x) => samePerson(x, p));
    if (at < 0) people.push(p);
    else if (!people[at].role.split(', ').includes(p.role)) people[at] = { ...people[at], role: `${people[at].role}, ${p.role}` };
  }
  return people;
}

// Training on a trail: the itinerary is "posted soon" until filled in.
function hikeBlocks(e: CalendarEvent): ContentBlock[] {
  const plan = rowsFromForm(e.itinerary).filter((r) => cell(r, 'activity'));
  const days = dayCells(plan);
  return [
    plan.length
      ? { type: 'table', eyebrow: 'Itinerary', title: 'The plan.', columns: ['Day', 'Time', 'Activity'], rows: plan.map((r, i) => [days[i], cell(r, 'time'), cell(r, 'activity')]) }
      : rich('Itinerary', 'The plan.'),
  ];
}

// A hike's AllTrails pages, one map each: the Link field, then the [label](link)s in its details.
export function eventTrailMaps({ url, details = '' }: Pick<CalendarEvent, 'url' | 'details'>): TrailMap[] {
  const listed = [...details.matchAll(/\[([^\][\n]{1,80})\]\((https:[^()\s]{1,500})\)/g)].map(([, label, link]) => ({ label, link }));
  const all = [...(url && !listed.some((l) => l.link === url) ? [{ label: '', link: url }] : []), ...listed];
  return all.filter((l) => allTrailsEmbed(l.link)).map((l) => ({ label: l.label, allTrailsUrl: l.link, googleMapsUrl: '', komootUrl: '' }));
}

// Details first; a poster stands in for details not written yet.
// Training sessions (tagged with a course) add their sections, "posted soon" until filled in.
export function eventPageBlocks(e: CalendarEvent): ContentBlock[] {
  const about = rich('About', e.course ? 'Course details.' : 'Details.', e.details);
  const details = e.details || (!e.course && !e.poster) ? [about] : [];
  if (!e.course) return [...details, ...(e.kind === 'Training' && e.hike ? hikeBlocks(e) : []), ...teamBlocks(e), ...programBlocks(e)];
  return [...details, ...(e.hike ? hikeBlocks(e) : []), ...programBlocks(e), ...trainingBlocks(e)];
}
