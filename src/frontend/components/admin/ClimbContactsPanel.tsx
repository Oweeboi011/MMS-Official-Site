import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { contactColumns, earlierContacts, type ContactSheet } from '../../data/climbContacts';
import { rowsFromForm, rowsProblem, rowsToForm, type RecordRow } from '../../data/records';
import { loadAllContacts, loadContacts, saveContacts } from '../../services/climbContacts';
import RecordsInput from '../RecordsInput';

type Run = (a: () => Promise<void>) => Promise<boolean>;

function Earlier({ items, onAdd }: { items: { from: string; row: RecordRow }[]; onAdd: (row: RecordRow) => void }) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="fee-group">From earlier climbs to this mountain</h3>
      <ul className="plain-list">
        {items.map(({ from, row }) => (
          <li key={`${from}|${String(row.name)}|${String(row.mobile)}`}>
            <strong>{String(row.name)}</strong> · {String(row.role)}{row.mobile ? ` · ${String(row.mobile)}` : ''}{row.notes ? ` · ${String(row.notes)}` : ''} <small>({from})</small>{' '}
            <button type="button" className="chip" onClick={() => onAdd(row)}>Add</button>
          </li>
        ))}
      </ul>
    </>
  );
}

// Guides, LGU, homestays, transport for one climb (admins only); earlier climbs to the same mountain suggest names.
export default function ClimbContactsPanel({ climbId, title, run, busy }: { climbId: string; title: string; run: Run; busy: boolean }) {
  const [value, setValue] = useState<string | null>(null);
  const [all, setAll] = useState<ContactSheet[]>([]);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let live = true;
    loadContacts(climbId).then((s) => { if (live) setValue(rowsToForm(s.rows)); }, () => { if (live) setValue('[]'); });
    loadAllContacts().then((s) => { if (live) setAll(s); }, () => undefined);
    return () => { live = false; };
  }, [climbId]);
  if (value === null) return null;
  const rows = rowsFromForm(value);
  const save = () => {
    const p = rowsProblem('Contacts', contactColumns, rows);
    setProblem(p ?? '');
    if (!p) void run(() => saveContacts(climbId, title, rows));
  };
  return (
    <details className="register-section">
      <summary><strong>Contacts ({rows.length}): officers, guides, LGU, homestay, transport (MMS members only)</strong></summary>
      <RecordsInput id="contacts" label="Contacts" columns={contactColumns} value={value} disabled={busy} onChange={setValue} />
      <Earlier items={earlierContacts(all, climbId, title, rows)} onAdd={(row) => setValue(rowsToForm([...rows, row]))} />
      {problem && <p role="alert" className="field-error">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save contacts</button>
      <p className="climb-muted">MMS members can see these; admins and contributors edit them. Saved with the climb so the next climb to this mountain can reuse them. <Link to="/activities/contacts">See every climb’s contacts</Link>.</p>
    </details>
  );
}
