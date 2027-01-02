import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DataTable from '../components/DataTable';
import PageHero from '../components/PageHero';
import AdminStats from '../components/admin/AdminStats';
import { AdminGate } from '../components/admin/RegistrationTable';
import { STATE_HELP, STATE_LABEL, filterPages, searchPages, siteMapPages, statusTiles, todoRows, type MapPage, type PageFacts } from '../data/siteMapStatus';
import { loadSiteFacts } from '../services/siteFacts';
import { csvRows } from '../lib/csv';
import { downloadCsv } from '../lib/download';

const SiteFlow = lazy(() => import('../components/admin/SiteFlow'));
const fixLabel = (to: string) => (to.startsWith('/admin/site-content') || to === '/content' ? 'Edit content' : 'Open admin');
const linkable = (path: string) => path.startsWith('/') && !path.includes(':') && !path.includes('#');

function Rows({ area, pages }: { area: string; pages: MapPage[] }) {
  return (
    <DataTable caption={area} head={['Page', 'Status', 'What is missing', 'Where to fix']}>
      {pages.map((p) => (
        <tr key={`${p.path}-${p.label}`}>
          <td>{linkable(p.path) ? <Link to={p.path}>{p.label}</Link> : p.label}<br /><small>{p.path}</small></td>
          <td><span className={`status-chip is-site-${p.state}`}>{STATE_LABEL[p.state]}</span></td>
          <td className="long-text">{p.state === 'live' ? <span className="climb-muted">Nothing to do.</span> : p.note}</td>
          <td>{p.fix && <Link to={p.fix}>{fixLabel(p.fix)}</Link>}</td>
        </tr>
      ))}
    </DataTable>
  );
}

function PageList({ pages, show }: { pages: MapPage[]; show: string }) {
  const [text, setText] = useState('');
  const shown = searchPages(filterPages(pages, show), text);
  const areas = [...new Set(shown.map((p) => p.area))];
  return (
    <>
      <div className="editor-field filter-wide"><label htmlFor="map-search">Search these pages</label><input id="map-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
      <p role="status">{shown.length} {shown.length === 1 ? 'page' : 'pages'}</p>
      {areas.map((area) => {
        const rows = shown.filter((p) => p.area === area);
        return <section key={area}><h2 className="admin-subhead">{area} ({rows.length})</h2><Rows area={area} pages={rows} /></section>;
      })}
    </>
  );
}

function SiteMap() {
  const [params] = useSearchParams(); // ?status= and ?view= in the address, so a view can be shared
  const [facts, setFacts] = useState<PageFacts | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    loadSiteFacts().then((f) => { if (current) setFacts(f); }, (e: Error) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, []);
  if (error) return <p role="alert">Couldn’t read the site content: {error}</p>;
  if (!facts) return <p role="status">Checking every page…</p>;
  const pages = siteMapPages(facts);
  const todo = filterPages(pages, '').length;
  const diagram = params.get('view') === 'diagram';
  const show = params.get('status') ?? '';
  const view = (to: string, label: string, on: boolean) => <Link className={`chip${on ? ' is-active' : ''}`} to={to} state={{ keepScroll: true }} aria-current={on ? 'true' : undefined}>{label}</Link>;
  return (
    <>
      <AdminStats items={statusTiles(pages)} current={diagram ? undefined : `?status=${show}`} />
      {Boolean(facts.unreadable?.length) && <p role="alert">Couldn’t read: {facts.unreadable?.join(', ')} (permissions or network). Pages that depend on them are shown as if empty.</p>}
      <div className="admin-tabs">
        {view(`?status=${show}`, 'List', !diagram)}
        {view('?view=diagram', 'Diagram', diagram)}
        <button type="button" className="chip" disabled={todo === 0} onClick={() => downloadCsv('site-to-do', csvRows(todoRows(pages)))}>Download to-do list ({todo})</button>
      </div>
      <details>
        <summary><strong>What each status means</strong></summary>
        <ul>{STATE_HELP.map(([state, help]) => <li key={state}><strong>{STATE_LABEL[state]}:</strong> {help}</li>)}</ul>
      </details>
      {diagram
        ? <Suspense fallback={<p role="status">Loading diagram…</p>}><SiteFlow pages={pages} facts={facts} /></Suspense>
        : <PageList pages={pages} show={show} />}
    </>
  );
}

// Every page and feature, and whether it is finished: where officers still owe content or a feature is not on.
export default function AdminSitemapPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Site map" intro="What is still missing on the site and where to fix it. Pick a number to see those pages." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell"><AdminGate>{() => <SiteMap />}</AdminGate></div></section></main>
    </>
  );
}
