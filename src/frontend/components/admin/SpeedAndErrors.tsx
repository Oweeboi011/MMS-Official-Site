import { errorGroups, type ErrorRow } from '../../data/insightStats';
import { speedByRoute, VITALS_MAX, type Vital } from '../../data/webVitals';
import { manilaStamp } from '../../lib/manila';
import DataTable from '../DataTable';

const TOP = 10;
const onSite = (path: string) => /^\/(?![/\\])/.test(path); // visitors write these rows: never link off the site

export function PageSpeed({ rows }: { rows: Vital[] }) {
  const routes = speedByRoute(rows);
  if (!routes.length) return <p className="climb-muted">No page speed recorded in the last 28 days.</p>;
  return (
    <>
      <p className="climb-muted">Three of four visits were this fast or faster. Good: main content within 2.5 s, response within 200 ms, layout shift under 0.1. Pages over a limit are marked.{rows.length >= VITALS_MAX && ` Only the newest ${VITALS_MAX} loads are counted, since ${manilaStamp(Math.min(...rows.map((r) => r.at)))}.`}</p>
      <DataTable caption="Page speed, last 28 days" head={['Page', 'Loads', 'Main content', 'Response', 'Layout shift']} num={['Loads', 'Main content', 'Response', 'Layout shift']}>
        {routes.map((r) => (
          <tr key={r.path}>
            <th scope="row">{r.path} {r.slow && <strong className="dupe-tag">Slow</strong>}</th>
            <td className="num">{r.loads}</td><td className="num">{(r.lcp / 1000).toFixed(1)} s</td>
            <td className="num">{r.inp === null ? '—' : `${r.inp} ms`}</td><td className="num">{r.cls === null ? '—' : r.cls.toFixed(2)}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}

export function TopErrors({ rows }: { rows: ErrorRow[] }) {
  const groups = errorGroups(rows).slice(0, TOP);
  if (!groups.length) return <p className="climb-muted">No page errors in the last 7 days.</p>;
  return (
    <DataTable caption="Top page errors, last 7 days" head={['Times', 'Last seen', 'Message', 'Pages']} num={['Times']}>
      {groups.map((g) => (
        <tr key={`${g.source}|${g.message}`}>
          <td className="num">{g.count}</td><td>{manilaStamp(g.last)}</td><td className="long-text">{g.message}</td>
          <td>{g.pages.map((p) => (onSite(p) ? <a key={p} className="chip" href={p}>{p}</a> : <span key={p}>{p} </span>))}</td>
        </tr>
      ))}
    </DataTable>
  );
}
