import { useState, type FormEvent } from 'react';
import { CONTACT_ROLES, changeContact, type ContactEntry, type ContactFields, type ContactSheet } from '../../data/climbContacts';
import { saveSheets } from '../../services/climbContacts';
import Modal from '../Modal';

type Run = (a: () => Promise<void>) => Promise<boolean>;
const where = (n: number) => (n === 1 ? '1 place' : `${n} places`);

function EditForm({ entry, busy, onSave, onCancel }: { entry: ContactEntry; busy: boolean; onSave: (f: ContactFields) => void; onCancel: () => void }) {
  const [f, setF] = useState<ContactFields>({ role: entry.role, name: entry.name, mobile: entry.mobile, place: entry.place, notes: entry.notes });
  const [problem, setProblem] = useState('');
  const set = (k: keyof ContactFields, v: string) => setF({ ...f, [k]: v });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) { setProblem('Add a name.'); return; }
    onSave({ ...f, name: f.name.trim(), mobile: f.mobile.trim(), place: f.place.trim(), notes: f.notes.trim() });
  };
  return (
    <form className="register-form" onSubmit={submit}>
      <div className="editor-field"><label htmlFor="ct-role">Role</label><select id="ct-role" value={f.role} onChange={(e) => set('role', e.target.value)}>{CONTACT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select></div>
      <div className="editor-field"><label htmlFor="ct-name">Name</label><input id="ct-name" maxLength={120} value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ct-mobile">Mobile or link</label><input id="ct-mobile" maxLength={200} value={f.mobile} onChange={(e) => set('mobile', e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ct-place">Mountain / place</label><input id="ct-place" maxLength={120} value={f.place} onChange={(e) => set('place', e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ct-notes">Notes (rate, schedule, tips)</label><textarea id="ct-notes" maxLength={300} rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></div>
      {problem && <p role="alert" className="field-error">{problem}</p>}
      <div className="editor-actions"><button type="submit" className="btn btn-primary" disabled={busy}>Save contact</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

// Edit or delete one contact everywhere it is saved (the reference list and each climb that lists it).
export default function ContactRowActions({ entry, sheets, run, busy }: { entry: ContactEntry; sheets: ContactSheet[]; run: Run; busy: boolean }) {
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const places = changeContact(sheets, entry.key, null).length;
  const apply = async (next: ContactFields | null) => {
    if (await run(() => saveSheets(changeContact(sheets, entry.key, next)))) setOpen(null);
  };
  return (
    <span className="row-links">
      <button type="button" className="chip" disabled={busy} aria-label={`Edit ${entry.name}`} onClick={() => setOpen('edit')}>Edit</button>
      <button type="button" className="chip" disabled={busy} aria-label={`Delete ${entry.name}`} onClick={() => setOpen('delete')}>Delete</button>
      {open === 'edit' && (
        <Modal title={`Edit ${entry.name}`} narrow busy={busy} onClose={() => setOpen(null)}>
          {places > 1 && <p className="climb-muted">Saved in {where(places)}: the change applies to all of them.</p>}
          <EditForm entry={entry} busy={busy} onCancel={() => setOpen(null)} onSave={(f) => void apply(f)} />
        </Modal>
      )}
      {open === 'delete' && (
        <Modal title={`Delete ${entry.name}?`} narrow busy={busy} onClose={() => setOpen(null)}>
          <p>This removes {entry.name} from {places > 1 ? `all ${where(places)} it is saved (reference list and climbs)` : 'where it is saved'}. It can’t be undone.</p>
          <div className="editor-actions"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void apply(null)}>Delete contact</button><button type="button" className="btn" onClick={() => setOpen(null)}>Cancel</button></div>
        </Modal>
      )}
    </span>
  );
}
