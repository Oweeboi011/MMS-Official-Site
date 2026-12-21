import { batchSummary } from '../../data/memberBatches';
import type { FullRow } from '../../data/memberDirectory';
import DataTable from '../DataTable';

// One row per batch; picking a batch filters the directory below.
export default function BatchSummary({ rows, onPick }: { rows: FullRow[]; onPick: (batch: string) => void }) {
  const lines = batchSummary(rows);
  if (!lines.length) return null;
  return (
    <details className="register-section">
      <summary><strong>By batch</strong> · {lines.length}</summary>
      <DataTable caption="MMS members by batch" head={['Batch', 'Members', 'Active (12 months)', 'Climbs joined', 'Climbs led', 'Talks']} num={['Members', 'Active (12 months)', 'Climbs joined', 'Climbs led', 'Talks']}>
        {lines.map((l) => (
          <tr key={l.batch}>
            <th scope="row">{l.batch === '—' ? 'Not set' : <button type="button" className="link-button" onClick={() => onPick(l.batch)}>{l.batch}</button>}</th>
            <td className="num">{l.members}</td><td className="num">{l.active}</td><td className="num">{l.climbs}</td><td className="num">{l.led}</td><td className="num">{l.talks}</td>
          </tr>
        ))}
      </DataTable>
    </details>
  );
}
