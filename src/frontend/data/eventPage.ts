// An event's own page: its blocks load only with that page (lazy), not with the calendar.
import type { CalendarEvent } from '../lib/monthGrid';
import type { ContentBlock } from './subpages';

const SOON = ['Posted soon by the organizers.'];
const paras = (text?: string) => (text ? text.split(/\n{2,}/) : SOON);
const lines = (text?: string) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

function trainingBlocks(e: CalendarEvent): ContentBlock[] {
  const needs = lines(e.needs);
  return [
    { type: 'text', eyebrow: 'Training', title: 'What trainees will do.', paragraphs: paras(e.activities) },
    { type: 'text', eyebrow: 'Training', title: 'What is expected of trainees.', paragraphs: paras(e.expectations) },
    needs.length ? { type: 'checklist', eyebrow: 'Prepare', title: 'What trainees need.', items: needs } : { type: 'text', eyebrow: 'Prepare', title: 'What trainees need.', paragraphs: SOON },
  ];
}

// Details first; training sessions (tagged with a course) add their sections, "posted soon" until filled in.
export function eventPageBlocks(e: CalendarEvent): ContentBlock[] {
  const about: ContentBlock = { type: 'text', eyebrow: 'About', title: e.course ? 'Course details.' : 'Details.', paragraphs: paras(e.details) };
  if (!e.course) return [about];
  return [...(e.details ? [about] : []), ...trainingBlocks(e)];
}
