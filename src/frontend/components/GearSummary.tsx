import { useEffect, useState } from 'react';
import { dueText, gearCsv, gearSpec, gearSummary, holdersByPerson, overdueGear, type Held } from '../data/gear';
import { downloadCsv } from '../lib/download';
import { listRows } from '../services/siteData';
import AdminStats from './admin/AdminStats';

type Docs = Record<string, unknown>[];
const itemLabel = (i: Held) => [`${i.gear} × ${i.qty}`, i.due && `(${dueText(i.due)})`, i.note && `(${i.note})`].filter(Boolean).join(' ');

// Totals and who holds what across all gear; `version` reloads it after the editor saves.
export default function GearSummary({ version }: { version: number }) {
  const [docs, setDocs] = useState<Docs | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    listRows(gearSpec).then((rows) => { if (live) { setDocs(rows.map((r) => r.data)); setError(''); } }, (e: Error) => { if (live) setError(`Couldn't load the gear summary: ${e.message}`); });
    return () => { live = false; };
  }, [version]);
  if (error) return <p role="alert">{error}</p>;
  if (!docs?.length) return null;
  const s = gearSummary(docs);
  const holders = holdersByPerson(docs);
  const late = overdueGear(docs);
  return (
    <section className="register-section">
      <AdminStats items={[['Gear items', String(s.items)], ['Pieces owned', String(s.owned)], ['Out with people', String(s.out)], ['In storage', String(s.inStorage)], ['Overdue', String(late.length), late.length > 0], ['Needs repair', String(s.repair.length), s.repair.length > 0]]} />
      {late.length > 0 && <div className="climb-notice" role="note">Overdue gear<ul>{late.map((i, n) => <li key={n}>{i.name}: {i.gear} × {i.qty}, {dueText(i.due).replace('Overdue, ', '')}</li>)}</ul></div>}
      {s.repair.length > 0 && <p role="note">Needs repair: {s.repair.join(', ')}</p>}
      <details>
        <summary><strong>Who has gear</strong> ({holders.length} {holders.length === 1 ? 'person' : 'people'})</summary>
        {holders.length === 0 ? <p className="climb-muted">Everything is in storage.</p> : (
          <ul>{holders.map((h) => (
            <li key={h.name}><strong>{h.name}</strong>: {h.items.map(itemLabel).join(', ')}</li>
          ))}</ul>
        )}
      </details>
      <p><button type="button" className="btn" onClick={() => downloadCsv('MMS gear', gearCsv(docs))}>Download CSV</button></p>
    </section>
  );
}
