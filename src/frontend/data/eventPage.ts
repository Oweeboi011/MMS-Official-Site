// An event's own page: its blocks load only with that page (lazy), not with the calendar.
import type { CalendarEvent } from '../lib/monthGrid';
import { BULLET } from '../lib/richEdit';
import { rowsFromForm } from './records';
import type { ContentBlock } from './subpages';

const SOON = 'Posted soon by the organizers.';
// Officer text renders as rich text (RichDoc): **bold**, *italic*, - lists, https links.
const rich = (eyebrow: string, title: string, text?: string): ContentBlock => ({ type: 'rich', eyebrow, title, text: text || SOON });
const lines = (text?: string) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

function trainingBlocks(e: CalendarEvent): ContentBlock[] {
  const needs = lines(e.needs);
  return [
    { ...rich('Training', 'What trainees will do.', e.activities), collapse: true },
    { ...rich('Training', 'What is expected of trainees.', e.expectations), collapse: true },
    // Plain lines: a checklist; any formatting (lists, bold, italic, links): rich text as typed.
    needs.length && !needs.some((l) => BULLET.test(l) || l.includes('*') || l.includes(']('))
      ? { type: 'checklist', eyebrow: 'Prepare', title: 'What trainees need.', items: needs }
      : rich('Prepare', 'What trainees need.', e.needs),
  ];
}

const cell = (row: Record<string, unknown>, key: string) => String(row[key] ?? '').trim();

// The run of show and who speaks, when the organizers have filled them in (any event).
function programBlocks(e: CalendarEvent): ContentBlock[] {
  const agenda = rowsFromForm(e.agenda).filter((r) => cell(r, 'activity'));
  const speakers = rowsFromForm(e.speakers).filter((r) => cell(r, 'name'));
  const blocks: ContentBlock[] = [];
  if (agenda.length) {
    blocks.push({ type: 'table', eyebrow: 'Agenda', title: 'Event flow.', columns: ['Time', 'Activity', 'Led by'], rows: agenda.map((r) => [cell(r, 'time'), cell(r, 'activity'), cell(r, 'lead')]) });
  }
  if (speakers.length) {
    const note = (r: Record<string, unknown>) => cell(r, 'org') || (cell(r, 'uid') ? 'MMS member' : undefined);
    blocks.push({ type: 'people', eyebrow: 'Speakers', title: 'Speakers and topics.', items: speakers.map((r) => ({ role: cell(r, 'topic') || 'Speaker', name: cell(r, 'name'), note: note(r), uid: cell(r, 'uid') || undefined })) });
  }
  return blocks;
}

function officerBlocks(e: CalendarEvent): ContentBlock[] {
  const officers = rowsFromForm(e.officers).filter((r) => cell(r, 'name'));
  if (!officers.length) return e.hike ? [rich('Officers', 'Officers joining.')] : [];
  return [{ type: 'people', eyebrow: 'Officers', title: 'Officers joining.', items: officers.map((r) => ({ role: cell(r, 'role') || 'Officer', name: cell(r, 'name'), uid: cell(r, 'uid') || undefined })) }];
}

// Training on a trail: the itinerary is "posted soon" until filled in.
function hikeBlocks(e: CalendarEvent): ContentBlock[] {
  const plan = rowsFromForm(e.itinerary).filter((r) => cell(r, 'activity'));
  return [
    plan.length
      ? { type: 'table', eyebrow: 'Itinerary', title: 'The plan.', columns: ['Day', 'Time', 'Activity'], rows: plan.map((r) => [cell(r, 'day'), cell(r, 'time'), cell(r, 'activity')]) }
      : rich('Itinerary', 'The plan.'),
  ];
}

// Details first; training sessions (tagged with a course) add their sections, "posted soon" until filled in.
export function eventPageBlocks(e: CalendarEvent): ContentBlock[] {
  const about = rich('About', e.course ? 'Course details.' : 'Details.', e.details);
  if (!e.course) return [about, ...(e.kind === 'Training' ? [...officerBlocks(e), ...(e.hike ? hikeBlocks(e) : [])] : []), ...programBlocks(e)];
  return [...(e.details ? [about] : []), ...officerBlocks(e), ...(e.hike ? hikeBlocks(e) : []), ...programBlocks(e), ...trainingBlocks(e)];
}
