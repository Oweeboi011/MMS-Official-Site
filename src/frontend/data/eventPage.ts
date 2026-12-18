// An event's own page: its blocks load only with that page (lazy), not with the calendar.
import type { CalendarEvent } from '../lib/monthGrid';
import { peso } from '../lib/peso';
import { BULLET } from '../lib/richEdit';
import { amountTotal, pesoLabel } from './feeModel';
import { OFFICER_ROLES } from './recordColumns';
import { rowsFromForm } from './records';
import type { ContentBlock } from './subpages';

const SOON = 'Posted soon by the organizers.';
// Officer text renders as rich text (RichDoc): **bold**, *italic*, - lists, https links.
const rich = (eyebrow: string, title: string, text?: string): ContentBlock => ({ type: 'rich', eyebrow, title, text: text || SOON });
const lines = (text?: string) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

// What trainees spend on their own (fare, food, rentals), with the total of the amounts given.
function expenseBlocks(e: CalendarEvent): ContentBlock[] {
  const rows = rowsFromForm(e.expenses).filter((r) => cell(r, 'item'));
  if (!rows.length) return [];
  const total = amountTotal(rows.map((r) => cell(r, 'amount')));
  const body = rows.map((r) => [cell(r, 'item'), pesoLabel(cell(r, 'amount')), cell(r, 'note')]);
  return [{ type: 'table', eyebrow: 'Budget', title: 'Expected expenses.', columns: ['Expense', 'Estimated', 'Note'], rows: [...body, ['Total (estimate)', peso(total), '']] }];
}

function trainingBlocks(e: CalendarEvent): ContentBlock[] {
  const needs = lines(e.needs);
  return [
    { ...rich('Training', 'What trainees will do.', e.activities), collapse: true },
    { ...rich('Training', 'What is expected of trainees.', e.expectations), collapse: true },
    // Plain lines: a checklist; any formatting (lists, bold, italic, links): rich text as typed.
    needs.length && !needs.some((l) => BULLET.test(l) || l.includes('*') || l.includes(']('))
      ? { type: 'checklist', eyebrow: 'Prepare', title: 'What trainees need.', items: needs }
      : rich('Prepare', 'What trainees need.', e.needs),
    ...expenseBlocks(e),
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

// Officers show in the side panel (like a climb's), never in the trainee list. On a hike, climb roles get their own card.
type EventOfficer = { role: string; name: string; uid: string };
const CLIMB_ROLES = new Set(OFFICER_ROLES.map((r) => r.toLowerCase()));
export function eventOfficers(e: CalendarEvent): { climb: EventOfficer[]; training: EventOfficer[] } {
  const all = rowsFromForm(e.officers).filter((r) => cell(r, 'name')).map((r) => ({ role: cell(r, 'role') || 'Officer', name: cell(r, 'name'), uid: cell(r, 'uid') }));
  const onClimb = (o: EventOfficer) => Boolean(e.hike) && CLIMB_ROLES.has(o.role.toLowerCase());
  return { climb: all.filter(onClimb), training: all.filter((o) => !onClimb(o)) };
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

// Details first; training sessions (tagged with a course) add their sections, "posted soon" until filled in.
export function eventPageBlocks(e: CalendarEvent): ContentBlock[] {
  const about = rich('About', e.course ? 'Course details.' : 'Details.', e.details);
  if (!e.course) return [about, ...(e.kind === 'Training' && e.hike ? hikeBlocks(e) : []), ...programBlocks(e)];
  return [...(e.details ? [about] : []), ...(e.hike ? hikeBlocks(e) : []), ...programBlocks(e), ...trainingBlocks(e)];
}
