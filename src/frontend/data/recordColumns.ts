// Row editors for records fields; own module so the columns load with the editor, not every page.
import type { RecordsKey } from './contentEntries';
import type { Column } from './records';

// Training sessions: who speaks on what (MMS member or outside speaker), and the session's run of show.
const SPEAKER_COLUMNS: Column[] = [
  { key: 'uid', label: 'MMS account (admins; fills the name)', kind: 'account', fills: 'name' },
  { key: 'name', label: 'Speaker', required: true, max: 120 },
  { key: 'topic', label: 'Topic', max: 200 },
  { key: 'org', label: 'From (outside speakers: their organization)', max: 120 },
];
const AGENDA_COLUMNS: Column[] = [
  { key: 'time', label: 'Time', max: 40 },
  { key: 'activity', label: 'Activity', required: true, max: 200 },
  { key: 'lead', label: 'Led by', max: 120 },
];
export const RECORD_COLUMNS: Record<RecordsKey, Column[]> = { agenda: AGENDA_COLUMNS, speakers: SPEAKER_COLUMNS };
