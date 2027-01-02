import { useState } from 'react';
import { errorGroups, errorsCsv, failuresByDay, type ErrorRow } from '../../data/insightStats';
import { downloadCsv } from '../../lib/download';
import { manilaStamp } from '../../lib/manila';
import { ERRORS_MAX } from '../../services/insights';
import DataTable from '../DataTable';
import { Bars, Panel } from './InsightPanels';

const TOP = 10;
const onSite = (path: string) => /^\/(?![/\\])/.test(path); // visitors write these rows: never link off the site

const PageLink = ({ path }: { path: string }) => (onSite(path) ? <a className="chip" href={path}>{path}</a> : <span>{path} </span>);

function Grouped({ rows }: { rows: ErrorRow[] }) {
  const [all, setAll] = useState(false);
  const groups = errorGroups(rows);
  return (
    <>
      <DataTable caption="Errors, repeats grouped" head={['Times', 'Last seen', 'Message', 'Where from', 'Pages']} num={['Times']}>
        {(all ? groups : groups.slice(0, TOP)).map((g) => (
          <tr key={`${g.type}|${g.source}|${g.message}`}>
            <td className="num">{g.count > 1 ? <strong className="dupe-tag">{g.count}</strong> : 1}</td><td>{manilaStamp(g.last)}</td><td className="long-text">{g.message}</td>
            <td>{g.type} · {g.source}</td><td>{g.pages.map((p) => <PageLink key={p} path={p} />)}</td>
          </tr>
        ))}
      </DataTable>
      {!all && groups.length > TOP && <p><button type="button" className="btn" onClick={() => setAll(true)}>Show all {groups.length}</button></p>}
    </>
  );
}

function Every({ rows }: { rows: ErrorRow[] }) {
  return (
    <DataTable caption="Every error" head={['When', 'Message', 'Where from', 'Page']}>
      {rows.map((e) => <tr key={e.id}><td>{manilaStamp(e.at)}</td><td className="long-text">{e.message}</td><td>{e.type} · {e.source}</td><td><PageLink path={e.path} /></td></tr>)}
    </DataTable>
  );
}

// One list of what went wrong, on pages and on the server, the most frequent first.
export default function SiteErrors({ rows, now }: { rows: ErrorRow[]; now: number }) {
  const [grouped, setGrouped] = useState(true);
  if (!rows.length) return <p className="climb-muted">No errors logged.</p>;
  return (
    <>
      {rows.length >= ERRORS_MAX && <p className="climb-muted">Only the newest {ERRORS_MAX} errors are counted, since {manilaStamp(Math.min(...rows.map((r) => r.at)))}.</p>}
      <Panel title="What went wrong">
        <div className="editor-actions">
          <button type="button" className={`chip${grouped ? ' is-active' : ''}`} aria-pressed={grouped} onClick={() => setGrouped(true)}>Repeats grouped ({errorGroups(rows).length})</button>
          <button type="button" className={`chip${grouped ? '' : ' is-active'}`} aria-pressed={!grouped} onClick={() => setGrouped(false)}>Every error ({rows.length})</button>
          <button type="button" className="btn" onClick={() => downloadCsv('recent-errors', errorsCsv(rows))}>Download CSV</button>
        </div>
        {grouped ? <Grouped rows={rows} /> : <Every rows={rows} />}
      </Panel>
      <Panel title="Errors per day, last 14 days"><Bars rows={failuresByDay(rows, now).map(([d, n]) => [d.slice(5), n, 'bad'])} /></Panel>
    </>
  );
}
