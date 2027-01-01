// Who may be enrolled on a Training record (#701), online or by an officer. Rules read `trainingIntake`: no value = nobody.
import { dateLabel } from './entryBlocks';
import type { Doc, Field, FormValues } from './siteSchemas';

const COURSE = 'trainingIntake.course';
const SESSION = 'trainingIntake.bmcProperEntryId';
const isTraining = (v: FormValues) => v.type === 'training';
const isLater = (v: FormValues) => isTraining(v) && v[COURSE] === 'later';

export const intakeFields: Field[] = [
  { key: COURSE, label: 'Who can register', kind: 'select', options: ['bmcm', 'later'], optionLabels: { bmcm: 'BMCM batch: any MMS member', later: 'Later course: only members who attended BMC Proper' }, section: 'Training (BMCM)', showIf: isTraining, hint: 'Confirm with TCom. Blank = nobody can register and officers can’t add anyone. Only admins can change this.' },
  { key: SESSION, label: 'BMC Proper session they must have attended', kind: 'properSession', max: 128, showIf: isLater, hint: 'Lists published calendar sessions marked "This session is BMC Proper". Attendance must be ticked on that session for the same account, also when an officer adds someone (no walk-ins without an account).' },
];

type Intake = { course: 'bmcm' } | { course: 'later'; bmcProperEntryId: string };

export function intakeOf(v: FormValues): Intake | null {
  if (!isTraining(v)) return null;
  if (v[COURSE] === 'bmcm') return { course: 'bmcm' };
  const session = String(v[SESSION] ?? '').trim();
  return isLater(v) && session ? { course: 'later', bmcProperEntryId: session } : null;
}

export const intakeProblem = (v: FormValues) => (isLater(v) && !intakeOf(v) ? 'Pick the BMC Proper session they must have attended.' : null);
export const intakeGap = (v: FormValues) => (isTraining(v) && !intakeOf(v) ? 'Set who can register (admins, under Training): until then nobody can register and officers can’t add trainees.' : null);

export const intakeKeys = intakeFields.map((f) => f.key);
// Left alone in the form: not sent, so an old form can't undo someone else's change.
export const untouchedIntake = (loaded: FormValues, now: FormValues) => (intakeKeys.every((k) => loaded[k] === now[k]) ? intakeKeys.filter((k) => k in now) : []);

export interface ProperSession { id: string; label: string }

// Same test as the rules' bmcProperAttendance, newest first.
export function properSessions(entries: Doc[]): ProperSession[] {
  return entries.flatMap((e) => {
    const d = (e.data ?? {}) as Record<string, string | undefined>;
    if (d.kind !== 'training' || d.course !== 'bmcm' || d.bmcProper !== '1' || d.removed === '1' || !d.rosterId) return [];
    const date = d.date ?? '';
    return [{ id: String(e.id), date, label: `${String(e.title)} (${dateLabel(date, d.endDate)}, ${date.slice(0, 4)})` }];
  }).sort((a, b) => b.date.localeCompare(a.date)).map(({ id, label }) => ({ id, label }));
}
