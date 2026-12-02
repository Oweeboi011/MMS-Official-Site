import type { AdminReg } from '../../data/adminRegistrations';
import { transportPlan } from '../../data/transport';
import { setPickupPoint } from '../../services/adminRegistrations';

// Who takes the organized transport, by pickup point; assign each rider here instead of opening every registration.
export default function TransportPanel({ regs, points = [], run, busy }: { regs: AdminReg[]; points?: string[]; run: (a: () => Promise<void>) => Promise<boolean>; busy: boolean }) {
  const plan = transportPlan(regs, points);
  if (!plan.riders.length) return null;
  const counts = [...plan.groups.map((g) => `${g.name}: ${g.riders.length}`), ...(plan.unset.length ? [`Not set: ${plan.unset.length}`] : []), `Own transport: ${plan.own}`];
  return (
    <details className="register-section">
      <summary><strong>Transport and pickup points</strong> · {plan.riders.length} riding</summary>
      <p>{counts.join(' · ')}</p>
      {points.length === 0 && <p>Add pickup points (e.g. Cubao, Buendia) in the climb form, then assign each rider here.</p>}
      <div className="admin-table"><table>
        <thead><tr><th>Name</th><th>Pickup point</th><th>Payment</th></tr></thead>
        <tbody>
          {plan.riders.map((r) => (
            <tr key={r.id}>
              <td>{r.name}</td>
              <td>
                <select aria-label={`Pickup point for ${r.name}`} value={points.includes(r.pickup) ? r.pickup : ''} disabled={busy || !points.length}
                  onChange={(e) => void run(() => setPickupPoint(r, e.target.value))}>
                  <option value="">Not set</option>
                  {points.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </td>
              <td>{r.paymentLabel}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </details>
  );
}
