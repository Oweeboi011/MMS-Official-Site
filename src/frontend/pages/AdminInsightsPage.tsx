import DataTable from '../components/DataTable';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import AdminStats from '../components/admin/AdminStats';
import { errorGroups, errorsCsv, trafficSummary, type ErrorRow } from '../data/insightStats';
import { downloadCsv } from '../lib/download';
import { Attention, Bars, Compliance, Failures, Money, Overview, Panel } from '../components/admin/InsightPanels';
import { PageSpeed, TopErrors } from '../components/admin/SpeedAndErrors';
import { AdminGate } from '../components/admin/RegistrationTable';
import { loadInsightData } from '../services/insightData';
import { recentAudit } from '../services/auditLog';
import { INSIGHTS, callInsight, recentErrors, recentViews, recentVitals, weekPageErrors } from '../services/insights';
import { manilaStamp } from '../lib/manila';

type Load<T> = { ok: true; value: T } | { ok: false; error: string } | null;

function useLoad<T>(load: () => Promise<T>): Load<T> {
  const [state, setState] = useState<Load<T>>(null);
  useEffect(() => {
    let live = true;
    load().then((value) => { if (live) setState({ ok: true, value }); }, (e: Error) => { if (live) setState({ ok: false, error: e.message }); });
    return () => { live = false; };
  }, [load]);
  return state;
}

const show = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v));
const when = (ms: number) => manilaStamp(ms);

function Loaded<T>({ load, children, what }: { load: () => Promise<T>; children: (value: T) => ReactNode; what: string }) {
  const [fn] = useState(() => load);
  const r = useLoad(fn);
  if (!r) return <p role="status">Loading {what}…</p>;
  if (!r.ok) return <p className="climb-muted">Not available: {r.error}</p>;
  return <>{children(r.value)}</>;
}

function ServiceCard({ name, title }: { name: string; title: string }) {
  return (
    <Panel title={title}>
      <Loaded load={() => callInsight(name)} what="">
        {(value) => <dl className="insight">{Object.entries(value).filter(([k]) => k !== 'folders').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{show(v)}</dd></div>)}</dl>}
      </Loaded>
    </Panel>
  );
}

function Traffic() {
  return (
    <Loaded load={() => recentViews().then((v) => trafficSummary(v, Date.now()))} what="views">
      {(t) => {
        if (!t.views) return <p className="climb-muted">No page views logged in the last 30 days.</p>;
        return (
          <>
            <AdminStats items={[['Views (30 days)', String(t.views)], ['Visits', String(t.sessions)], ['Views per day', String(Math.round(t.views / 30))]]} />
            <Panel title="Views per day, last 30 days"><Bars rows={t.perDay.map(([d, n]) => [d.slice(5), n])} /></Panel>
            <Panel title="Most viewed pages"><DataTable caption="Most viewed pages" head={['Page', 'Views']} num={['Views']}>{t.top.map(([path, n]) => <tr key={path}><th scope="row">{path}</th><td className="num">{n}</td></tr>)}</DataTable></Panel>
          </>
        );
      }}
    </Loaded>
  );
}

function ErrorList({ rows }: { rows: ErrorRow[] }) {
  const [grouped, setGrouped] = useState(true);
  if (!rows.length) return <p className="climb-muted">No errors logged.</p>;
  const groups = errorGroups(rows);
  return (
    <>
      <div className="editor-actions">
        <button type="button" className={`chip${grouped ? ' is-active' : ''}`} aria-pressed={grouped} onClick={() => setGrouped(true)}>Repeats grouped ({groups.length})</button>
        <button type="button" className={`chip${grouped ? '' : ' is-active'}`} aria-pressed={!grouped} onClick={() => setGrouped(false)}>Every error ({rows.length})</button>
        <button type="button" className="btn" onClick={() => downloadCsv('recent-errors', errorsCsv(rows))}>Download CSV</button>
      </div>
      {grouped
        ? <DataTable caption="Recent errors, repeats grouped" head={['Times', 'Last seen', 'Type', 'Source', 'Message', 'Pages']} num={['Times']}>{groups.map((g) => <tr key={`${g.type}|${g.source}|${g.message}`}><td className="num">{g.count > 1 ? <strong className="dupe-tag">{g.count}</strong> : 1}</td><td>{when(g.last)}</td><td>{g.type}</td><td>{g.source}</td><td className="long-text">{g.message}</td><td>{g.pages.join(', ')}</td></tr>)}</DataTable>
        : <DataTable caption="Recent errors" head={['When', 'Type', 'Source', 'Message', 'Page']}>{rows.map((e) => <tr key={e.id}><td>{when(e.at)}</td><td>{e.type}</td><td>{e.source}</td><td className="long-text">{e.message}</td><td>{e.path}</td></tr>)}</DataTable>}
    </>
  );
}

function RecentErrors() {
  return (
    <Panel title="Recent errors">
      <Loaded load={recentErrors} what="errors">{(rows) => <ErrorList rows={rows} />}</Loaded>
    </Panel>
  );
}

function Activity() {
  return (
    <Panel title="Recent admin activity">
      <Loaded load={() => recentAudit(10)} what="activity">
        {(rows) => (rows.length ? (
          <div className="admin-table card-table"><table>
            <thead><tr><th scope="col">When</th><th scope="col">Admin</th><th scope="col">Action</th><th scope="col">Target</th></tr></thead>
            <tbody>{rows.map((e) => <tr key={e.id}><td data-label="When">{when(e.createdAt)}</td><td data-label="Admin">{e.actorName}</td><td data-label="Action">{e.action}</td><td data-label="Target">{e.targetLabel || e.targetId}</td></tr>)}</tbody>
          </table></div>
        ) : <p className="climb-muted">No admin actions logged yet.</p>)}
      </Loaded>
      <p><Link className="btn" to="/admin/audit">Open the full audit log →</Link></p>
    </Panel>
  );
}

function Figures() {
  const [now] = useState(() => Date.now());
  return (
    <Loaded load={loadInsightData} what="figures">
      {(data) => (
        <>
          <Overview data={data} />
          <h2 className="insight-head" id="insights-money">Registrations and payments</h2>
          <Money data={data} now={now} />
          <Compliance data={data} />
          <h2 className="insight-head" id="insights-attention">Needs attention</h2>
          <Attention data={data} now={now} />
          <h2 className="insight-head" id="insights-failures">Errors and notifications</h2>
          <Failures data={data} now={now} />
        </>
      )}
    </Loaded>
  );
}

const JUMPS = [['insights-money', 'Payments'], ['insights-attention', 'Needs attention'], ['insights-failures', 'Failures'], ['insights-traffic', 'Traffic'], ['insights-speed', 'Page speed'], ['insights-services', 'Services'], ['insights-errors', 'Recent errors'], ['insights-activity', 'Admin activity']] as const;

// #157 / #156: how the site and its services are doing (admins only; callables check the role too).
export default function AdminInsightsPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Insights" intro="Registrations, payments, compliance, errors, traffic and the health and cost of the services." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell insights-shell">
        <AdminGate>{() => (
          <>
            <nav aria-label="Insights sections" className="admin-tabs">
              {JUMPS.map(([id, label]) => <a key={id} className="chip" href={`#${id}`}>{label}</a>)}
            </nav>
            <Figures />
            <h2 className="insight-head" id="insights-traffic">Traffic</h2>
            <Traffic />
            <div id="insights-speed"><Panel title="Page speed"><Loaded load={recentVitals} what="page speed">{(rows) => <PageSpeed rows={rows} />}</Loaded></Panel></div>
            <h2 className="insight-head" id="insights-services">Services</h2>
            <div className="panel-grid">{INSIGHTS.map(([name, title]) => <ServiceCard key={name} name={name} title={title} />)}</div>
            <div id="insights-errors"><Panel title="Top page errors this week"><Loaded load={weekPageErrors} what="errors">{(rows) => <TopErrors rows={rows} />}</Loaded></Panel><RecentErrors /></div>
            <div id="insights-activity"><Activity /></div>
          </>
        )}</AdminGate>
      </div></section></main>
    </>
  );
}
