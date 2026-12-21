import { feeCollection, moneyCheck } from '../../data/climbMoney';
import type { AdminReg } from '../../data/adminRegistrations';
import { peso } from '../../lib/peso';
import AdminStats from './AdminStats';

// Old app per-fee breakdown: what each fee line should bring in and what verified money covers so far.
export function FeeCollectionCard({ regs }: { regs: AdminReg[] }) {
  const lines = feeCollection(regs);
  if (!lines.length) return null;
  return (
    <section className="panel">
      <h3>Collection by fee</h3>
      <div className="admin-table"><table>
        <thead><tr><th scope="col">Fee</th><th scope="col" className="num">Due</th><th scope="col" className="num">Collected</th><th scope="col" className="num">Left</th></tr></thead>
        <tbody>{lines.map((l) => (
          <tr key={l.label}><td>{l.label}</td><td className="num">{peso(l.expected)}</td><td className="num">{peso(l.collected)}</td><td className="num">{peso(Math.max(0, l.expected - l.collected))}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="climb-muted">Partial payments split across a person&apos;s fees by price, as in the post-climb report.</p>
    </section>
  );
}

// Old app reconciliation card: money by review state, plus rows whose numbers don't add up.
export function MoneyCheckCard({ regs }: { regs: AdminReg[] }) {
  const c = moneyCheck(regs);
  const issues = c.overpaid.length + c.mismatched.length;
  return (
    <section className="panel">
      <h3>Money check</h3>
      <AdminStats items={[['Verified', peso(c.verified)], ['Awaiting review', peso(c.awaiting), c.awaiting > 0], ['Rejected', peso(c.rejected)], ['Refunded', peso(c.refunds)], ['Net received', peso(c.verified - c.refunds)]]} />
      {issues === 0 ? <p className="climb-muted">Payments and statuses agree.</p> : (
        <ul>
          {c.overpaid.map(({ reg, credit }) => <li key={`o-${reg.id}`} className="dupe-tag">⚠ {reg.name}: overpaid by {peso(credit)} (refund or apply as credit)</li>)}
          {c.mismatched.map(({ reg, stored, actual }) => <li key={`m-${reg.id}`} className="dupe-tag">⚠ {reg.name}: status says {stored}, payments say {actual}</li>)}
        </ul>
      )}
    </section>
  );
}
