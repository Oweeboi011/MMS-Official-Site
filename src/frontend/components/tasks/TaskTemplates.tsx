import { useCallback, useEffect, useState } from 'react';
import type { ClimbChoice } from '../../data/taskExtras';
import { TEMPLATE_COLUMNS, formToRows, tasksFromTemplate, templateToForm, type TaskTemplate } from '../../data/taskTemplates';
import type { TaskInput } from '../../data/tasks';
import { rowsToForm, rowsFromForm } from '../../data/records';
import type { Account } from '../../services/auth';
import { loadTemplates, removeTemplate, saveTemplate } from '../../services/tasks';
import RecordsInput from '../RecordsInput';
import ConfirmButton from '../ConfirmButton';

type Run = (work: () => Promise<void>) => Promise<boolean>;

// Admins write a template once; anyone on the board adds its tasks for a climb (due N days before it) or a date.
function UseTemplate({ t, climbs, busy, onAdd }: { t: TaskTemplate; climbs: ClimbChoice[]; busy: boolean; onAdd: (inputs: TaskInput[]) => void }) {
  const [climb, setClimb] = useState('');
  const [date, setDate] = useState('');
  const picked = climbs.find((c) => c.path === climb);
  const anchor = picked?.start ?? date;
  return (
    <div className="admin-filterbar">
      <div className="editor-field"><label htmlFor={`tt-climb-${t.id}`}>For climb</label>
        <select id={`tt-climb-${t.id}`} value={climb} onChange={(e) => setClimb(e.target.value)}><option value="">No climb</option>{climbs.map((c) => <option key={c.path} value={c.path}>{c.label}</option>)}</select></div>
      {!picked && <div className="editor-field"><label htmlFor={`tt-date-${t.id}`}>Or due before</label><input id={`tt-date-${t.id}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>}
      <div className="filter-actions"><button type="button" className="btn" disabled={busy || !t.rows.length} onClick={() => onAdd(tasksFromTemplate(t, anchor, climb))}>Add {t.rows.length} tasks</button></div>
    </div>
  );
}

function EditTemplate({ t, busy, onSave, onCancel }: { t?: TaskTemplate; busy: boolean; onSave: (name: string, rows: ReturnType<typeof formToRows>) => void; onCancel: () => void }) {
  const [name, setName] = useState(t?.name ?? '');
  const [rows, setRows] = useState(() => rowsToForm(t ? templateToForm(t) : []));
  const list = formToRows(rowsFromForm(rows));
  return (
    <div className="register-section">
      <div className="editor-field"><label htmlFor="tt-name">Template name</label><input id="tt-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <RecordsInput id="tt-rows" label="Tasks" columns={TEMPLATE_COLUMNS} value={rows} disabled={busy} onChange={setRows} />
      <button type="button" className="btn btn-primary" disabled={busy || !name.trim() || !list.length} onClick={() => onSave(name, list)}>Save template</button>{' '}
      <button type="button" className="link-button" onClick={onCancel}>Cancel</button>
    </div>
  );
}

export default function TaskTemplates({ account, climbs, busy, run, onAdd }: { account: Account; climbs: ClimbChoice[]; busy: boolean; run: Run; onAdd: (inputs: TaskInput[]) => void }) {
  const [list, setList] = useState<TaskTemplate[] | null>(null);
  const [editing, setEditing] = useState<TaskTemplate | 'new' | null>(null);
  const admin = account.role === 'admin';
  const reload = useCallback(() => loadTemplates().then(setList, () => setList([])), []);
  useEffect(() => { void reload(); }, [reload]);
  const act = (work: () => Promise<void>) => void run(async () => { await work(); setEditing(null); await reload(); });
  if (!list) return <p role="status">Loading templates…</p>;
  return (
    <>
      {list.length === 0 && <p className="climb-muted">No templates yet.{admin ? ' Add one with the tasks a climb or event always needs.' : ' An admin can add them.'}</p>}
      {list.map((t) => (
        <section key={t.id} className="register-section" aria-label={t.name}>
          <h3 className="fee-group">{t.name}</h3>
          <p className="climb-muted">{t.rows.map((r) => r.title).join(' · ')}</p>
          <UseTemplate t={t} climbs={climbs} busy={busy} onAdd={onAdd} />
          {admin && <p><button type="button" className="chip" onClick={() => setEditing(t)}>Edit</button> <ConfirmButton label="Delete template" title={`Delete ${t.name}?`} confirm="Delete template" disabled={busy} run={run} action={async () => { await removeTemplate(t); setEditing(null); await reload(); }}><p>Tasks already added from it stay. This can’t be undone.</p></ConfirmButton></p>}
        </section>
      ))}
      {admin && !editing && <button type="button" className="btn" onClick={() => setEditing('new')}>New template</button>}
      {admin && editing && <EditTemplate key={editing === 'new' ? 'new' : editing.id} t={editing === 'new' ? undefined : editing} busy={busy}
        onCancel={() => setEditing(null)} onSave={(name, rows) => act(() => saveTemplate(account, name, rows, editing === 'new' ? undefined : editing.id))} />}
    </>
  );
}
