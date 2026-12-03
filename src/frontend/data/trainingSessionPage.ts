// A training session's own page: its blocks load only with that page (lazy), not with the calendar.
import type { CalendarEvent } from '../lib/monthGrid';
import type { ContentBlock } from './subpages';

const SOON = ['Posted soon by the training officers.'];
const paras = (text?: string) => (text ? text.split(/\n{2,}/) : SOON);
const lines = (text?: string) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

// Course details on a session's page; every section shows, "posted soon" until filled in.
export function sessionPageBlocks(e: CalendarEvent): ContentBlock[] {
  const needs = lines(e.needs);
  return [
    ...(e.details ? [{ type: 'text' as const, eyebrow: 'About', title: 'Course details.', paragraphs: paras(e.details) }] : []),
    { type: 'text', eyebrow: 'Training', title: 'What trainees will do.', paragraphs: paras(e.activities) },
    { type: 'text', eyebrow: 'Training', title: 'What is expected of trainees.', paragraphs: paras(e.expectations) },
    needs.length ? { type: 'checklist', eyebrow: 'Prepare', title: 'What trainees need.', items: needs } : { type: 'text', eyebrow: 'Prepare', title: 'What trainees need.', paragraphs: SOON },
  ];
}
