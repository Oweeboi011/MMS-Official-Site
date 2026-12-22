import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import AdminStats from '../components/admin/AdminStats';
import { AdminGate } from '../components/admin/RegistrationTable';
import { STATE_LABEL, searchPages, todoRows, siteMapPages, stateCounts, type MapPage, type PageFacts, type PageState } from '../data/siteMapStatus';
import { loadSiteFacts } from '../services/siteFacts';
import { csvRows } from '../lib/csv';
import { downloadCsv } from '../lib/download';

const SiteFlow = lazy(() => import('../components/admin/SiteFlow'));
const FILTERS: (PageState | 'all')[] = ['all', 'partial', 'sample', 'off', 'readonly', 'unverified', 'live'];
const linkable = (path: string) => path.startsWith('/') && !path.includes(':') && !path.includes('#');

function Rows({ pages }: { pages: MapPage[] }) {
  return (
    <div className="admin-table">
      <table>
        <thead><tr><th scope="col">Page</th><th scope="col">Status</th><th scope="col">What is missing</th><th scope="col"><span className="sr-only">Fix</span></th></tr></thead>
        <tbody>
          {pages.map((p) => (
            <tr key={`${p.path}-${p.label}`}>
              <td>{linkable(p.path) ? <Link to={p.path}>{p.label}</Link> : p.label}<br /><small>{p.path}</small></td>
              <td><span className={`status-chip is-site-${p.state}`}>{STATE_LABEL[p.state]}</span></td>
              <td className="long-text">{p.state === 'live' ? <span className="climb-muted">Nothing to do.</span> : p.note}</td>
              <td>{p.fix && <Link to={p.fix}>{p.fix.includes('#') ? 'Edit content' : 'Open admin'}</Link>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SiteMap() {
  const [pages, setPages] = useState<MapPage[] | null>(null);
  const [error, setError] = useState('');
  const [unreadable, setUnreadable] = useState<string[]>([]);
  const [facts, setFacts] = useState<PageFacts | null>(null);
  const [view, setView] = useState<'diagram' | 'table'>('diagram');
  const [filter, setFilter] = useState<PageState | 'all'>('all');
  const [text, setText] = useState('');
  useEffect(() => {
    let current = true;
    loadSiteFacts().then((f) => { if (current) { setFacts(f); setPages(siteMapPages(f)); setUnreadable(f.unreadable ?? []); } }, (e: Error) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, []);
  if (error) return <p role="alert">Couldn’t read the site content: {error}</p>;
  if (!pages || !facts) return <p role="status">Checking every page…</p>;
  const counts = stateCounts(pages);
  const shown = searchPages(pages.filter((p) => filter === 'all' || p.state === filter), text);
  const areas = [...new Set(shown.map((p) => p.area))];
  const todo = pages.length - counts.live;
  return (
    <>
      <AdminStats items={[[ 'Pages and features', String(pages.length)], ['Live', String(counts.live)], ['Partial', String(counts.partial), counts.partial > 0], ['Sample copy', String(counts.sample), counts.sample > 0], ['Off', String(counts.off)], ['Read-only', String(counts.readonly), counts.readonly > 0], ['Not verified here', String(counts.unverified), counts.unverified > 0]]} />
      {unreadable.length > 0 && <p role="alert">Couldn’t read: {unreadable.join(', ')} (permissions or network). Pages that depend on them are shown as if empty.</p>}
      <p className="climb-muted">Live shows real data. Partial is missing some data. Sample copy is placeholder text not yet confirmed by officers. Off is a feature not switched on yet. Read-only features cannot accept changes in this build. Not verified here means this browser cannot read the deployed status.</p>
      <p><button type="button" className="btn" disabled={todo === 0} onClick={() => downloadCsv('site-to-do', csvRows(todoRows(pages)))}>Download to-do list ({todo})</button></p>
      <nav className="admin-tabs" aria-label="View">
        {(['diagram', 'table'] as const).map((v) => <button key={v} type="button" className={`chip${v === view ? ' is-active' : ''}`} onClick={() => setView(v)}>{v === 'diagram' ? 'Diagram' : 'List'}</button>)}
      </nav>
      {view === 'diagram' && <Suspense fallback={<p role="status">Loading diagram…</p>}><SiteFlow pages={pages} facts={facts} /></Suspense>}
      {view === 'table' && (
        <>
          <nav className="admin-tabs" aria-label="Filter by status">
            {FILTERS.map((s) => <button key={s} type="button" className={`chip${s === filter ? ' is-active' : ''}`} onClick={() => setFilter(s)}>{s === 'all' ? 'All' : STATE_LABEL[s]}</button>)}
          </nav>
          <div className="editor-field"><label htmlFor="map-search">Search pages</label><input id="map-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
          {areas.length === 0 && <p>No pages match.</p>}
          {areas.map((a) => <section key={a}><h3 className="admin-subhead">{a}</h3><Rows pages={shown.filter((p) => p.area === a)} /></section>)}
        </>
      )}
    </>
  );
}

// Every page and feature, and whether it is finished: where officers still owe content or a feature is not on.
export default function AdminSitemapPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Site map" intro="Every page and feature of the site, with its content status, write availability and backend settings that need verification." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell"><AdminGate>{() => <SiteMap />}</AdminGate></div></section></main>
    </>
  );
}
