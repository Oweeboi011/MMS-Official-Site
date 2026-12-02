import { useEffect, useState } from 'react';
import type { RecordRow } from '../data/records';
import { loadContacts } from '../services/climbContacts';

// Admins on the climb page: this climb's guides, LGU, homestays, transport (read-only; edit under Registrants).
export default function ClimbContacts({ id }: { id: string }) {
  const [rows, setRows] = useState<RecordRow[] | null>(null);
  useEffect(() => {
    let live = true;
    loadContacts(id).then((s) => { if (live) setRows(s.rows); }, () => { if (live) setRows([]); });
    return () => { live = false; };
  }, [id]);
  if (!rows) return null;
  return (
    <section className="aside-card" aria-labelledby="climb-contacts">
      <h2 id="climb-contacts">Contacts (admins only)</h2>
      {rows.length ? (
        <dl className="fact-list">
          {rows.map((r, i) => (
            <div key={i /* position is the identity */}>
              <dt>{String(r.role)}</dt>
              <dd>{String(r.name)}{r.mobile ? <> · <a href={`tel:${String(r.mobile).replace(/[^\d+]/g, '')}`}>{String(r.mobile)}</a></> : null}{r.notes ? <small className="climb-muted"> · {String(r.notes)}</small> : null}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="climb-muted">None yet. Add them under Registrants → Contacts.</p>}
    </section>
  );
}
