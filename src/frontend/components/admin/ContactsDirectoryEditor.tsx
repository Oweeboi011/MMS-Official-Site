import { useState } from 'react';
import { contactColumns, DIRECTORY_MAX } from '../../data/climbContacts';
import { rowsFromForm, rowsProblem, rowsToForm, type RecordRow } from '../../data/records';
import { saveDirectory } from '../../services/climbContacts';
import RecordsInput from '../RecordsInput';

type Run = (a: () => Promise<void>) => Promise<boolean>;

// Contacts kept for future reference (LGU, guides, homestays…), not tied to one climb. Climbs to the same place suggest them.
export default function ContactsDirectoryEditor({ initial, run, busy }: { initial: RecordRow[]; run: Run; busy: boolean }) {
  const [value, setValue] = useState(() => rowsToForm(initial));
  const [problem, setProblem] = useState('');
  const rows = rowsFromForm(value);
  const save = () => {
    const p = rows.length > DIRECTORY_MAX ? `Keep it to ${DIRECTORY_MAX} contacts.` : rowsProblem('Contacts', contactColumns, rows);
    setProblem(p ?? '');
    if (!p) void run(() => saveDirectory(rows));
  };
  return (
    <details className="register-section" open={!initial.length}>
      <summary><strong>Add or edit reference contacts ({initial.length})</strong></summary>
      <p className="climb-muted">For contacts worth keeping beyond one climb: tourism / LGU offices, guides, homestays, transport. Set the mountain or place so a later climb there suggests them.</p>
      <RecordsInput id="directory-contacts" label="Reference contacts" columns={contactColumns} value={value} disabled={busy} onChange={setValue} />
      {problem && <p role="alert" className="field-error">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save contacts</button>
    </details>
  );
}
