// Row editors for records fields; own module so the columns load with the editor, not every page.
import type { RecordsKey } from './contentEntries';
import type { Column, GroupWords } from './records';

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
// Who serves at an event, by shift; people without an account stay as typed names.
const TEAM_COLUMNS: Column[] = [
  { key: 'shift', label: 'Shift', max: 120 },
  { key: 'role', label: 'Role', required: true, max: 80, suggestions: ['Overall team lead', 'Team lead', 'Lead medic', 'Lead striker', 'Medic', 'Striker', 'Volunteer'] },
  { key: 'uid', label: 'MMS account (admins; fills the name)', kind: 'account', fills: 'name' },
  { key: 'name', label: 'Name', required: true, max: 120 },
  { key: 'note', label: 'Note', max: 120 },
];
// Training money: fees trainees pay (like a climb's fee lines).
const FEE_COLUMNS: Column[] = [
  { key: 'label', label: 'Fee', required: true, max: 120 },
  { key: 'amount', label: 'Amount (₱)', max: 12 },
  { key: 'optional', label: 'Optional', kind: 'bool' },
  { key: 'traineesOnly', label: 'Trainees only', kind: 'bool' },
  { key: 'speakersPay', label: 'Speakers pay', kind: 'bool' },
  { key: 'sponsorTrainees', label: 'Sponsored for trainees', kind: 'bool' },
  { key: 'sponsorSpeakers', label: 'Sponsored for speakers', kind: 'bool' },
  { key: 'sponsorTcom', label: 'Sponsored for TCom', kind: 'bool' },
  { key: 'sponsorExecom', label: 'Sponsored for ExeCom', kind: 'bool' },
  { key: 'sponsoredBy', label: 'Sponsored by (e.g. MMS funds)', max: 80 },
  { key: 'note', label: 'Note', max: 200 },
];
export const RECORD_COLUMNS: Record<RecordsKey, Column[]> = { agenda: AGENDA_COLUMNS, speakers: SPEAKER_COLUMNS, officers: OFFICER_COLUMNS, itinerary: ITINERARY_COLUMNS, fees: FEE_COLUMNS, team: TEAM_COLUMNS };
// Agenda and itinerary rows are edited under their day (+ Add day), a team under its shift.
export const RECORD_GROUP_BY: Partial<Record<RecordsKey, string>> = { agenda: 'day', itinerary: 'day', team: 'shift' };
export const RECORD_GROUP_WORDS: Partial<Record<RecordsKey, GroupWords>> = { team: { group: 'Shift', row: 'person' } };
// Many columns with tick boxes: each row edits as a labelled card instead of a wide table.
export const RECORD_CARDS: ReadonlySet<RecordsKey> = new Set(['fees']);
