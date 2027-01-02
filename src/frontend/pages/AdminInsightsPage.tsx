import DataTable from '../components/DataTable';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import AdminStats from '../components/admin/AdminStats';
import { trafficSummary } from '../data/insightStats';
import { Attention, Bars, Compliance, Money, Notices, Overview, Panel } from '../components/admin/InsightPanels';
import Loaded from '../components/admin/Loaded';
import PageSpeed from '../components/admin/PageSpeed';
import ServiceCards from '../components/admin/ServiceCards';
import SiteErrors from '../components/admin/SiteErrors';
import { AdminGate } from '../components/admin/RegistrationTable';
import { loadInsightData } from '../services/insightData';
import { recentAudit } from '../services/auditLog';
import { recentErrors, recentViews, recentVitals } from '../services/insights';
import { manilaStamp } from '../lib/manila';

function Traffic() {
  return (
    <Loaded load={() => recentViews().then((v) => trafficSummary(v, Date.now()))} what="views">
      {(t) => {
        if (!t.views) return <p className="climb-muted">No page views logged in the last 30 days.</p>;
        return (
          <>
            <AdminStats items={[['Views (30 days)', String(t.views)], ['Visits', String(t.sessions)], ['Views per day', String(Math.round(t.views / 30))]]} />
            <div className="panel-grid">
            <Panel title="Views per day, last 14 days"><Bars rows={t.perDay.slice(-14).map(([d, n]) => [d.slice(5), n])} /></Panel>
            <Panel title="Most viewed pages"><DataTable caption="Most viewed pages" head={['Page', 'Views']} num={['Views']}>{t.top.map(([path, n]) => <tr key={path}><th scope="row">{path}</th><td className="num">{n}</td></tr>)}</DataTable></Panel>
            </div>
          </>
        );
      }}
    </Loaded>
  );
}

function Activity() {
  return (
    <Panel title="Latest 10 actions">
      <Loaded load={() => recentAudit(10)} what="activity">
        {(rows) => (rows.length ? (
          <div className="admin-table card-table"><table>
            <thead><tr><th scope="col">When</th><th scope="col">Admin</th><th scope="col">Action</th><th scope="col">Target</th></tr></thead>
            <tbody>{rows.map((e) => <tr key={e.id}><td data-label="When">{manilaStamp(e.createdAt)}</td><td data-label="Admin">{e.actorName}</td><td data-label="Action">{e.action}</td><td data-label="Target">{e.targetLabel || e.targetId}</td></tr>)}</tbody>
          </table></div>
        ) : <p className="climb-muted">No admin actions logged yet.</p>)}
      </Loaded>
      <p><Link className="btn" to="/admin/audit">Open the full audit log →</Link></p>
    </Panel>
  );
}

function Figures({ now }: { now: number }) {
  return (
    <Loaded load={loadInsightData} what="figures">
      {(data) => (
        <>
          <Overview data={data} />
          <h2 className="insight-head" id="insights-attention">Needs attention</h2>
          <Attention data={data} now={now} />
          <h2 className="insight-head" id="insights-money">Registrations and payments</h2>
          <Money data={data} now={now} />
          <div className="panel-grid">
            <Compliance data={data} />
            <Panel title="Notifications sent (latest 500)"><Notices types={data.noticeTypes} /></Panel>
          </div>
        </>
      )}
    </Loaded>
  );
}

const JUMPS = [['insights-attention', 'Needs attention'], ['insights-money', 'Payments'], ['insights-errors', 'Errors'], ['insights-traffic', 'Traffic'], ['insights-speed', 'Page speed'], ['insights-services', 'Services'], ['insights-activity', 'Admin activity']] as const;

// #157 / #156: how the site and its services are doing (admins only; callables check the role too).
export default function AdminInsightsPage() {
  const [now] = useState(() => Date.now());
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Insights" intro="What needs attention first, then payments, errors, traffic and what the services use and cost." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell insights-shell">
        <AdminGate>{() => (
          <>
            <nav aria-label="Insights sections" className="admin-tabs">
              {JUMPS.map(([id, label]) => <a key={id} className="chip" href={`#${id}`}>{label}</a>)}
            </nav>
            <Figures now={now} />
            <h2 className="insight-head" id="insights-errors">Errors</h2>
            <Loaded load={recentErrors} what="errors">{(rows) => <SiteErrors rows={rows} now={now} />}</Loaded>
            <h2 className="insight-head" id="insights-traffic">Traffic</h2>
            <Traffic />
            <h2 className="insight-head" id="insights-speed">Page speed</h2>
            <Panel title="Real visits, last 28 days"><Loaded load={recentVitals} what="page speed">{(rows) => <PageSpeed rows={rows} />}</Loaded></Panel>
            <h2 className="insight-head" id="insights-services">Services</h2>
            <ServiceCards />
            <h2 className="insight-head" id="insights-activity">Admin activity</h2>
            <Activity />
          </>
        )}</AdminGate>
      </div></section></main>
    </>
  );
}
