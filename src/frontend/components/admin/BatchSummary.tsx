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
      <DataTable caption="MMS members by batch" head={['Batch', 'Members', 'Active (12 months)', 'Climbs joined', 'Climbs led', 'Talks']}>
        {lines.map((l) => (
          <tr key={l.batch}>
            <th scope="row">{l.batch === '—' ? 'Not set' : <button type="button" className="link-button" onClick={() => onPick(l.batch)}>{l.batch}</button>}</th>
            <td>{l.members}</td><td>{l.active}</td><td>{l.climbs}</td><td>{l.led}</td><td>{l.talks}</td>
          </tr>
        ))}
      </DataTable>
    </details>
  );
}
