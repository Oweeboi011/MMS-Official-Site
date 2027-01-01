// Optional parts of a Facebook post. Only what the page shows to everyone: no training fees, no people lists.
import type { CalendarEvent } from '../lib/monthGrid';
import { plainText } from '../lib/plainText';
import type { ClimbDetail } from './climbDetail';
import { isTraining } from './climbs';
import { rowsFromForm } from './records';

export interface PostSection { label: string; text: string; on: boolean } // on: ticked at first

const section = (icon: string, label: string, body: string, on: boolean): PostSection[] =>
  (body ? [{ label, text: `${icon} ${label.toUpperCase()}\n${body}`, on }] : []);
const bullets = (items: string[]) => items.map((i) => `• ${i}`).join('\n');

interface Step { day: string; time: string; activity: string }
// A day is named once, and only when there is more than one.
function plan(steps: Step[]): string {
  const days = new Set(steps.map((s) => s.day)).size > 1;
  return steps.map((s, i) => {
    const line = `• ${[s.time, s.activity].filter(Boolean).join(' – ')}`;
    if (!days || !s.day || s.day === steps[i - 1]?.day) return line;
    return [...(i ? [''] : []), s.day, line].join('\n');
  }).join('\n');
}
const steps = (json?: string): Step[] => rowsFromForm(json)
  .map((r) => ({ day: String(r.day ?? '').trim(), time: String(r.time ?? '').trim(), activity: String(r.activity ?? '').trim() })).filter((s) => s.activity);

// Before it happens: what to pay, learn and bring. A recap leaves these out.
const PREPARE = new Set(['Fees', 'What trainees will do', 'What is expected', 'What to bring']);
const recap = (parts: PostSection[], past: boolean) => (past ? parts.filter((p) => !PREPARE.has(p.label)) : parts);

export function climbSections(c: ClimbDetail): PostSection[] {
  const fees = isTraining(c) ? [] : c.fees.map(([fee, amount, who]) => `${fee}: ${amount}` + (who === 'Everyone' ? '' : ` (${who})`));
  return recap([
    ...section('📝', 'About', plainText(c.description), true),
    ...section('🥾', 'Trail facts', bullets(c.stats.map((s) => `${s.label}: ${s.value}`)), true),
    ...section('🗓️', 'Itinerary', plan(c.itinerary.flatMap((d, i) => d.entries.map((e) => ({ ...e, day: d.day || `Day ${i + 1}` })))), true),
    ...section('💰', 'Fees', bullets(fees), true),
    ...section('📚', 'What trainees will do', plainText(c.courseDetails), true),
    ...section('✅', 'What is expected', plainText(c.expectations), false),
    ...section('🎒', 'What to bring', bullets(c.thingsToBring), false),
  ], c.over);
}

export const eventSections = (e: CalendarEvent, past = false): PostSection[] => recap([
  ...section('📝', 'About', plainText(e.details), true),
  ...section('🗓️', 'Agenda', plan(steps(e.agenda)), true),
  ...section('🥾', 'Itinerary', e.hike && (e.course || e.kind === 'Training') ? plan(steps(e.itinerary)) : '', true),
  ...(e.course ? [ // as on its page: leftovers on other events stay out
    ...section('📚', 'What trainees will do', plainText(e.activities), true),
    ...section('✅', 'What is expected', plainText(e.expectations), false),
    ...section('🎒', 'What to bring', plainText(e.needs), false),
  ] : []),
], past);

// After the page's link: Facebook previews a post's first link, and the parts may hold others.
export const withSections = (text: string, parts: PostSection[]): string => [text, ...parts.map((p) => p.text)].join('\n\n');
