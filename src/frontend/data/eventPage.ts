// An event's own page: its blocks load only with that page (lazy), not with the calendar.
import type { CalendarEvent } from '../lib/monthGrid';
import type { ContentBlock } from './subpages';

const SOON = 'Posted soon by the organizers.';
// Officer text renders as rich text (RichDoc): **bold**, *italic*, - lists, https links.
const rich = (eyebrow: string, title: string, text?: string): ContentBlock => ({ type: 'rich', eyebrow, title, text: text || SOON });
const lines = (text?: string) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

function trainingBlocks(e: CalendarEvent): ContentBlock[] {
  const needs = lines(e.needs);
  return [
    rich('Training', 'What trainees will do.', e.activities),
    rich('Training', 'What is expected of trainees.', e.expectations),
    needs.length ? { type: 'checklist', eyebrow: 'Prepare', title: 'What trainees need.', items: needs } : rich('Prepare', 'What trainees need.'),
  ];
}

// Details first; training sessions (tagged with a course) add their sections, "posted soon" until filled in.
export function eventPageBlocks(e: CalendarEvent): ContentBlock[] {
  const about = rich('About', e.course ? 'Course details.' : 'Details.', e.details);
  if (!e.course) return [about];
  return [...(e.details ? [about] : []), ...trainingBlocks(e)];
}
