import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import ShowMore, { useShowMore } from '../components/ShowMore';
import { AdminGate } from '../components/admin/RegistrationTable';
import { useAdminList } from '../components/admin/useAdminList';
import { NO_AUDIT_FILTER, auditCsv, auditOptions, filterAudit, type AuditFilter, type AuditRow } from '../data/auditFilter';
import { downloadCsv } from '../lib/download';
import { recentAudit } from '../services/auditLog';
import { manilaStamp } from '../lib/manila';

const when = (ms: number) => manilaStamp(ms);

function Filters({ rows, f, setF }: { rows: AuditRow[]; f: AuditFilter; setF: (f: AuditFilter) => void }) {
  const set = (k: keyof AuditFilter) => (v: string) => setF({ ...f, [k]: v });
  const pick = (id: string, label: string, k: 'actor' | 'action' | 'kind', key: 'actorName' | 'action' | 'targetType') => (
    <div className="editor-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={f[k] ?? ''} onChange={(e) => set(k)(e.target.value)}>
        <option value="">All</option>
        {auditOptions(rows, key).map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
  return (
    <>
      {pick('audit-actor', 'Who', 'actor', 'actorName')}
      {pick('audit-action', 'Action', 'action', 'action')}
      {pick('audit-kind', 'On', 'kind', 'targetType')}
      <div className="editor-field"><label htmlFor="audit-from">From</label><input id="audit-from" type="date" value={f.from} onChange={(e) => set('from')(e.target.value)} /></div>
      <div className="editor-field"><label htmlFor="audit-to">To</label><input id="audit-to" type="date" value={f.to} onChange={(e) => set('to')(e.target.value)} /></div>
    </>
  );
}

function Log() {
  const { rows, message } = useAdminList(recentAudit);
  const [params] = useSearchParams();
  const target = params.get('target') ?? '';
  // ?target=<id> (from an account's detail) shows only entries about that account.
  const [f, setF] = useState<AuditFilter>(target ? { ...NO_AUDIT_FILTER, target } : NO_AUDIT_FILTER);
  const page = useShowMore();
  if (!rows) return <p role="status">{message || 'Loading…'}</p>;
  if (!rows.length) return <p>Nothing logged yet.</p>;
  const shown = filterAudit(rows, f);
  return (
    <>
      <div className="admin-filterbar">
        <Filters rows={rows} f={f} setF={setF} />
        <div className="filter-actions">
          <button type="button" className="chip" disabled={f === NO_AUDIT_FILTER} onClick={() => setF(NO_AUDIT_FILTER)}>Clear filters</button>
          <button type="button" className="btn" disabled={!shown.length} onClick={() => downloadCsv('audit-log', auditCsv(shown))}>Download CSV ({shown.length})</button>
        </div>
      </div>
      <p className="climb-muted">Showing {shown.length} of the newest {rows.length} entries{f.target ? ' about one account' : ''}.</p>
      <div className="admin-table">
        <table>
          <caption className="sr-only">Admin actions, newest first</caption>
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">On</th></tr></thead>
          <tbody>
            {shown.slice(0, page.limit).map((e) => {
              const target = e.targetType === 'climb' ? <Link to={`/admin/climbs/${e.targetId}`}>{e.targetLabel || 'climb'}</Link> : (e.targetLabel || e.targetId);
              return <tr key={e.id}><td>{when(e.createdAt)}</td><td>{e.actorName}</td><td>{e.action}{e.details && ` · ${e.details}`}</td><td>{target}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <ShowMore shown={Math.min(page.limit, shown.length)} total={shown.length} onMore={page.more} />
    </>
  );
}

// #163: who changed statuses, verified payments, added walk-ins, edited notes or meetings (append-only by rules).
export default function AdminAuditPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Audit log" intro="Sensitive admin actions, newest first. Entries can’t be edited or deleted." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{() => <Log />}</AdminGate>
      </div></section></main>
    </>
  );
}
