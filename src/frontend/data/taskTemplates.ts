// Task templates (Tasks #16, owner 2026-12-21): admins write named task lists in the app; "Add from template" creates
// them, due a set number of days before a climb or date. No content is built in.
import { COMMITTEES, blankTaskInput, type TaskInput } from './tasks';
import type { Column, RecordRow } from './records';

export interface TemplateRow { title: string; committee: TaskInput['committee']; daysBefore: number; notes: string }
export interface TaskTemplate { id: string; name: string; rows: TemplateRow[] }

export const TEMPLATE_COLUMNS: Column[] = [
  { key: 'title', label: 'Task', required: true, max: 200 },
  { key: 'committee', label: 'Committee', kind: 'select', options: COMMITTEES.map(([, n]) => n), required: true },
  { key: 'daysBefore', label: 'Days before (blank: no due date)', max: 3 },
  { key: 'notes', label: 'Notes', max: 500 },
];

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const committeeOf = (v: unknown): TaskInput['committee'] => COMMITTEES.find(([k, n]) => k === v || n === v)?.[0] ?? 'execom';
// Whole days 0–365; blank or anything else = no due date (-1).
function daysOf(v: unknown): number {
  if (v === '' || v === null || v === undefined) return -1;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 365 ? n : -1;
}

const toTemplateRow = (r: Record<string, unknown>): TemplateRow =>
  ({ title: str(r.title).trim().slice(0, 200), committee: committeeOf(r.committee), daysBefore: daysOf(r.daysBefore), notes: str(r.notes).trim().slice(0, 500) });

export const toTemplate = (id: string, d: Record<string, unknown>): TaskTemplate =>
  ({ id, name: str(d.name), rows: (Array.isArray(d.rows) ? d.rows : []).map((r) => toTemplateRow(r as Record<string, unknown>)).filter((r) => r.title) });

// Editor rows ↔ stored rows (committee shown by name, days as text).
export const templateToForm = (t: TaskTemplate): RecordRow[] =>
  t.rows.map((r) => ({ title: r.title, committee: COMMITTEES.find(([k]) => k === r.committee)?.[1] ?? 'ExeCom', daysBefore: r.daysBefore < 0 ? '' : String(r.daysBefore), notes: r.notes }));
export const formToRows = (rows: RecordRow[]): TemplateRow[] => rows.map((r) => toTemplateRow(r)).filter((r) => r.title);

const minusDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

// The tasks to create: due `daysBefore` days before the anchor day (none without a day), linked to the climb if picked.
export function tasksFromTemplate(t: TaskTemplate, anchor: string, link: string): TaskInput[] {
  return t.rows.map((r) => ({
    ...blankTaskInput(), title: r.title, committee: r.committee, notes: r.notes, link,
    dueDate: anchor && r.daysBefore >= 0 ? minusDays(anchor, r.daysBefore) : '',
  }));
}
