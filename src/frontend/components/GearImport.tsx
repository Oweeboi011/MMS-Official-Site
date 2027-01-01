import { useState } from 'react';
import { IMPORT_TEMPLATE, type GearPlan } from '../data/gearImport';
import { csvRows } from '../lib/csv';
import { downloadCsv } from '../lib/download';
import { checkGearFile, importGear } from '../services/gear';

interface State { text: string; plan: GearPlan | null; busy: string; error: string; done: string }
const START: State = { text: '', plan: null, busy: '', error: '', done: '' };
const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

function Plan({ plan }: { plan: GearPlan }) {
  if (plan.problems.length) {
    return <div role="alert" className="field-error"><p>Nothing was added. Fix these in the file, then choose it again:</p><ul>{plan.problems.slice(0, 20).map((p) => <li key={p}>{p}</li>)}</ul>{plan.problems.length > 20 && <p>And {plan.problems.length - 20} more.</p>}</div>;
  }
  return (
    <div role="status">
      <p><strong>{items(plan.add.length)} to add.</strong> Nothing is saved yet.</p>
      {plan.add.length > 0 && <ul>{plan.add.map((v) => <li key={String(v.name)}>{String(v.name)} × {String(v.total)}{v.notes ? ` (${String(v.notes)})` : ''}</li>)}</ul>}
      {plan.skipped.length > 0 && <p>Already listed, left as is: {plan.skipped.join(', ')}.</p>}
      {plan.ignored.length > 0 && <p>Columns not imported: {plan.ignored.join(', ')}.</p>}
    </div>
  );
}

// Choose a file → see what would be added → add it. Who holds what is entered per item (it needs their account).
export default function GearImport({ onImported }: { onImported: () => void }) {
  const [s, setS] = useState(START);
  const choose = async (file?: File) => {
    if (!file) return;
    setS({ ...START, busy: 'Checking the file…' });
    try {
      const text = await file.text();
      setS({ ...START, text, plan: await checkGearFile(text) });
    } catch (e) {
      setS({ ...START, error: `Couldn’t check the file: ${(e as Error).message}` });
    }
  };
  const add = async () => {
    setS({ ...s, busy: 'Adding…', error: '' });
    try {
      const { add: added } = await importGear(s.text);
      setS({ ...START, done: `Added ${items(added.length)}.` });
      onImported();
    } catch (e) {
      // The items may be saved even if the answer never arrived: show the live list rather than claim either way.
      setS({ ...s, busy: '', error: `Couldn’t confirm the import: ${(e as Error).message} Check the list below. Trying again is safe: items already there are skipped.` });
      onImported();
    }
  };
  const ready = s.plan && !s.plan.problems.length && s.plan.add.length > 0;
  return (
    <details className="register-section">
      <summary><strong>Import from a spreadsheet</strong></summary>
      <p className="climb-muted">Save the sheet as CSV UTF-8 with the headings Gear, Total owned and Notes. New items are added; gear already listed is not changed. Add photos and who has it on each item after.</p>
      <p><button type="button" className="link-button" onClick={() => downloadCsv('MMS gear template', csvRows(IMPORT_TEMPLATE))}>Download a template</button></p>
      <div className="editor-field">
        <label htmlFor="gear-file">CSV file</label>
        <input id="gear-file" type="file" accept=".csv,text/csv" disabled={Boolean(s.busy)} onClick={(e) => { e.currentTarget.value = ''; /* the same file, fixed, can be chosen again */ }} onChange={(e) => void choose(e.target.files?.[0])} />
      </div>
      {s.busy && <p role="status">{s.busy}</p>}
      {s.plan && <Plan plan={s.plan} />}
      {ready && <button type="button" className="btn btn-primary" disabled={Boolean(s.busy)} onClick={() => void add()}>Add {items(s.plan!.add.length)}</button>}
      {s.error && <p role="alert" className="field-error">{s.error}</p>}
      {s.done && <p role="status" className="form-saved">{s.done}</p>}
    </details>
  );
}
