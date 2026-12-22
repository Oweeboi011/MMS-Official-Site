import type { BatchCount } from '../../data/users';

// Accounts per batch, so officers see which batches still lack batch years or membership numbers.
export default function BatchCounts({ counts, onPick }: { counts: BatchCount[]; onPick: (key: string) => void }) {
  const noBatch = counts.find((c) => !c.batch)?.accounts ?? 0;
  return (
    <details className="register-section">
      <summary><strong>Accounts per batch</strong>{noBatch > 0 && <span className="dupe-tag"> · {noBatch} with no batch yet</span>}</summary>
      <div className="admin-table"><table>
        <thead><tr><th scope="col">Batch year</th><th scope="col" className="num">Accounts</th><th scope="col" className="num">No membership no.</th></tr></thead>
        <tbody>
          {counts.map((c) => (
            <tr key={c.batch || 'none'}>
              <td><button type="button" className="link-button" onClick={() => onPick(c.batch ? `batch:${c.batch}` : 'nobatch')}>{c.batch || 'No batch yet'}</button></td>
              <td className="num">{c.accounts}</td>
              <td className="num">{c.noNumber > 0 ? <span className="dupe-tag">{c.noNumber}</span> : 0}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </details>
  );
}
