import type { AdminReg } from '../../data/adminRegistrations';
import { selfPaidSummary } from '../../data/climbers';
import { pesoLabel } from '../../data/feeModel';
import DataTable from '../DataTable';

// Fees parties pay the venue or locals themselves: they take part, but MMS doesn't collect these.
export default function SelfPaidPanel({ regs }: { regs: AdminReg[] }) {
  const ctx = regs[0]?.ctx;
  const s = ctx ? selfPaidSummary(regs, ctx) : { rows: [], total: 0 };
  if (!s.rows.length) return null;
  return (
    <details className="register-section">
      <summary><strong>Paid directly, not through MMS</strong> · {pesoLabel(String(s.total))} not collected</summary>
      <p className="climb-muted">Set per person in Edit registration → Paid directly.</p>
      <DataTable caption="Fees paid directly" head={['Fee', 'People', 'Not collected', 'Who']} num={['People', 'Not collected']}>
        {s.rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td className="num">{r.people}</td><td className="num">{pesoLabel(String(r.total))}</td><td>{r.names.join(', ')}</td></tr>)}
      </DataTable>
    </details>
  );
}
