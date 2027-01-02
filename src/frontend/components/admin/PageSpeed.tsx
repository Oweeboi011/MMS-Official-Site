import { speedByRoute, VITALS_MAX, type Vital } from '../../data/webVitals';
import { manilaStamp } from '../../lib/manila';
import DataTable from '../DataTable';

export default function PageSpeed({ rows }: { rows: Vital[] }) {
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
