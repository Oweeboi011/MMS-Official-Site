import { expectedFees } from '../../data/feeEngine';
import { feeLines, feeTotal, type FeeItem } from '../../data/registration';
import type { SectionProps } from './RegisterFields';

function party(n: number) {
  if (!n) return '';
  return ` for you + ${n} guest${n > 1 ? 's' : ''}`;
}
const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;

// What you'll owe: required fees, the guest fee if you're a guest, and optional extras you tick.
export default function FeeBreakdown({ fees, startIso, form, set }: SectionProps & { fees: FeeItem[]; startIso: string }) {
  if (!fees.length) return null;
  const lines = feeLines(fees, form.memberType, form.extras);
  const { tba } = feeTotal(lines);
  // Guests owe per-person fees too (an infant may be free by age).
  const { total } = expectedFees({ id: 'new', memberType: form.memberType, feeBreakdown: lines, guests: form.guests }, { fees, startIso, groups: {} });
  return (
    <fieldset className="register-section">
      <legend>Fees</legend>
      <ul className="fee-lines">
        {fees.map((f, i) => {
          const line = lines[i];
          if (f.isGuestFee && !line.selected) return null; // members never see the guest fee
          return (
            <li key={f.label}>
              {f.optional && !f.isGuestFee
                ? <label><input type="checkbox" checked={line.selected} onChange={(e) => set('extras', { ...form.extras, [f.label]: e.target.checked })} /> {f.label}</label>
                : <span>{f.label}</span>}
              <span>{f.amount}</span>
              {f.note && <small>{f.note}</small>}
            </li>
          );
        })}
      </ul>
      <p className="fee-total"><strong>Total{party(form.guests.length)}: {peso(total)}{tba ? ' + amounts still TBA' : ''}</strong></p>
      <p className="climb-muted">You can pay after registering. Payment details come with your confirmation.</p>
    </fieldset>
  );
}
