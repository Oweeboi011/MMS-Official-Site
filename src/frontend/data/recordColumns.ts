// Row editors for records fields; own module so the columns load with the editor, not every page.
import type { RecordsKey } from './contentEntries';
import type { Column } from './records';

export const OFFICER_ROLES = ['Senior Team Leader', 'Team Leader', 'Assistant Team Leader', 'Scribe', 'Off-Site Monitoring'] as const;
export const TRAINING_STAFF_ROLES = ['Training officer', 'Speaker'] as const; // Training records; Speaker sets speaker fees

// Training sessions: who speaks on what (MMS member or outside speaker), and the session's run of show.
const SPEAKER_COLUMNS: Column[] = [
  { key: 'uid', label: 'MMS account (admins; fills the name)', kind: 'account', fills: 'name' },
  { key: 'name', label: 'Speaker', required: true, max: 120 },
  { key: 'topic', label: 'Topic', max: 200 },
  { key: 'org', label: 'From (outside speakers: their organization)', max: 120 },
];
const AGENDA_COLUMNS: Column[] = [
  { key: 'day', label: 'Day', max: 40 },
  { key: 'time', label: 'Time', max: 40 },
  { key: 'activity', label: 'Activity', required: true, max: 200 },
  { key: 'lead', label: 'Led by', max: 120 },
];
// Training hikes: officers on the trail (as on climbs) and the day-by-day plan.
const OFFICER_COLUMNS: Column[] = [
  { key: 'role', label: 'Role (climb roles list as Climb officers on a hike; others as Training officers)', required: true, max: 80, suggestions: [...OFFICER_ROLES, 'Training officer'] },
  { key: 'uid', label: 'MMS account (admins; fills the name)', kind: 'account', fills: 'name' },
  { key: 'name', label: 'Name', required: true, max: 120 },
];
const ITINERARY_COLUMNS: Column[] = [
  { key: 'day', label: 'Day', max: 40 },
  { key: 'time', label: 'Time', max: 40 },
  { key: 'activity', label: 'Activity', required: true, max: 200 },
];
// Training money: fees trainees pay (like a climb's fee lines) and what they spend on their own.
const FEE_COLUMNS: Column[] = [
  { key: 'label', label: 'Fee', required: true, max: 120 },
  { key: 'amount', label: 'Amount (₱)', max: 12 },
  { key: 'optional', label: 'Optional', kind: 'bool' },
  { key: 'traineesOnly', label: 'Trainees only', kind: 'bool' },
  { key: 'speakersPay', label: 'Speakers pay', kind: 'bool' },
  { key: 'note', label: 'Note', max: 200 },
];
const EXPENSE_COLUMNS: Column[] = [
  { key: 'item', label: 'Expense', required: true, max: 120 },
  { key: 'amount', label: 'Estimate (₱)', max: 12 },
  { key: 'note', label: 'Note', max: 200 },
];
export const RECORD_COLUMNS: Record<RecordsKey, Column[]> = { agenda: AGENDA_COLUMNS, speakers: SPEAKER_COLUMNS, officers: OFFICER_COLUMNS, itinerary: ITINERARY_COLUMNS, fees: FEE_COLUMNS, expenses: EXPENSE_COLUMNS };
// Multi-day sessions: agenda and itinerary rows are edited under their day (+ Add day).
export const RECORD_GROUP_BY: Partial<Record<RecordsKey, string>> = { agenda: 'day', itinerary: 'day' };
// Many columns with tick boxes: each row edits as a labelled card instead of a wide table.
export const RECORD_CARDS: ReadonlySet<RecordsKey> = new Set(['fees']);
