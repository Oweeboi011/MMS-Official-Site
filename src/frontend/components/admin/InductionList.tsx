import { useEffect, useState } from 'react';
import { dateLabel } from '../../data/entryBlocks';
import { eventId } from '../../data/eventRsvp';
import { STEP_LABEL, inductionList, newInduction, oathEvents, stepCounts, stepOf, validYear, withGraduates, type InductionRecord } from '../../data/induction';
import type { CalendarEvent } from '../../lib/monthGrid';
import { manilaDay } from '../../lib/manila';
import type { TraineeRow } from '../../data/traineeTracker';
import { loadInduction, saveRecord } from '../../services/traineeTracker';
import AdminStats from './AdminStats';

type Save = (r: InductionRecord) => void;

function Row({ r, oaths, busy, onSave }: { r: InductionRecord; oaths: CalendarEvent[]; busy: boolean; onSave: Save }) {
  const [where, setWhere] = useState(r.inductedAt);
  const step = stepOf(r);
  return (
    <tr>
      <td data-label="Batch">{r.year}</td>
      <th scope="row">{r.name}</th>
      <td data-label="Step"><span className={`trainee-badge${step === 'induction' ? '' : ' is-done'}`}>{STEP_LABEL[step]}</span></td>
      <td data-label="Inducted">
        <label className="tracker-override"><input type="checkbox" checked={r.inducted} disabled={busy} onChange={(e) => onSave({ ...r, inducted: e.target.checked, inductedAt: where })} /> Inducted</label>{' '}
        {r.inducted && <input aria-label={`Where and when ${r.name} was inducted`} placeholder="e.g. Mt. G2, 2–4 May 2026" maxLength={200} value={where} disabled={busy} onChange={(e) => setWhere(e.target.value)} onBlur={() => where !== r.inductedAt && onSave({ ...r, inductedAt: where })} />}
      </td>
      <td data-label="Oath">
        <select aria-label={`Oath taking for ${r.name}`} value={r.oathEventId} disabled={busy || !r.inducted} onChange={(e) => onSave({ ...r, oathEventId: e.target.value })}>
          <option value="">—</option>
          {oaths.map((o) => <option key={eventId(o)} value={eventId(o)}>{`${dateLabel(o.start, o.end)} · ${o.title}`}</option>)}
        </select>{' '}
        <label className="tracker-override"><input type="checkbox" checked={r.oathTaken} disabled={busy || !r.inducted} onChange={(e) => onSave({ ...r, oathTaken: e.target.checked })} /> Taken</label>
      </td>
    </tr>
  );
}

function AddPerson({ busy, onAdd }: { busy: boolean; onAdd: Save }) {
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const ok = name.trim() && validYear(year);
  return (
    <form className="admin-filterbar bulk-bar" onSubmit={(e) => { e.preventDefault(); if (ok) { onAdd(newInduction(name, year)); setName(''); setYear(''); } }}>
      <div className="editor-field"><label htmlFor="ind-name">Name</label><input id="ind-name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="ind-year">Batch</label><input id="ind-year" inputMode="numeric" maxLength={4} placeholder="2024" value={year} onChange={(e) => setYear(e.target.value)} /></div>
      <div className="filter-actions"><button type="submit" className="btn" disabled={busy || !ok}>Add as ready for induction</button></div>
    </form>
  );
}

// TCom: probationary members ready for an induction hike, then inducted and ready for the oath (every batch).
// `trainees`: the open batch, so people who graduated by attendance are listed. `onSaved`: the page reloads them.
export default function InductionList({ by, events, trainees, year, onSaved }: { by: string; events: CalendarEvent[]; trainees: TraineeRow[]; year: string; onSaved: () => void }) {
  const [stored, setStored] = useState<InductionRecord[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reload = () => loadInduction().then((r) => setStored(r), () => setError('Couldn’t load the induction list.'));
  useEffect(() => { void reload(); }, []);
  const save: Save = (r) => {
    setBusy(true);
    setError('');
    saveRecord(r.year, by, r).then(() => { onSaved(); return reload(); }, () => setError('Could not save. Try again.')).finally(() => setBusy(false));
  };
  const rows = stored && inductionList(withGraduates(stored, trainees, year));
  const oaths = oathEvents(events, manilaDay(new Date()));
  const counts = rows ? stepCounts(rows) : null;
  return (
    <section className="register-section" aria-label="Induction and oath">
      <h2>Induction and oath</h2>
      <p className="climb-muted">Probationary members of any batch: ready for an induction hike, then inducted and ready for oath taking. Tick Inducted and note where and when; pick the oath taking, then tick Taken. An admin then updates the account under Membership stage.</p>
      {counts && <AdminStats items={[['Ready for induction hike', String(counts.induction), counts.induction > 0], ['Ready for oath taking', String(counts.oath), counts.oath > 0]]} />}
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <p role="status">Loading…</p>}
      {rows && rows.length === 0 && <p>No one listed yet.</p>}
      {rows && rows.length > 0 && (
        <div className="admin-table"><table>
          <thead><tr><th scope="col">Batch</th><th scope="col">Name</th><th scope="col">Step</th><th scope="col">Induction</th><th scope="col">Oath</th></tr></thead>
          <tbody>{rows.map((r) => <Row key={`${r.year}__${r.key}`} r={r} oaths={oaths} busy={busy} onSave={save} />)}</tbody>
        </table></div>
      )}
      <AddPerson busy={busy} onAdd={save} />
    </section>
  );
}
